// Offline validation for prepared store assets and optional captured screenshots.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { inflateSync } = require('node:zlib');
const store = path.resolve(__dirname, '../store');

function pngInfo(bytes) {
  assert.ok(bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', 'Expected PNG');
  assert.equal(bytes.toString('ascii', 12, 16), 'IHDR', 'Missing PNG header');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), depth: bytes[24], color: bytes[25] };
}
function rgbPng(filename) {
  const info = pngInfo(fs.readFileSync(filename));
  assert.equal(info.depth, 8, 'Expected 8-bit PNG');
  assert.equal(info.color, 2, 'Expected RGB PNG without alpha');
  return info;
}
function validAndroidSize(width, height) {
  const low = Math.min(width, height), high = Math.max(width, height);
  return low >= 320 && high <= 3840 && high <= 2.3 * low;
}
function validIosSize(width, height) {
  const sizes = [[1206, 2622], [1179, 2556], [1320, 2868], [1290, 2796], [1260, 2736], [1284, 2778], [1242, 2688]];
  return sizes.some(([w, h]) => width === w && height === h);
}
function validIpadSize(width, height) {
  return [[2064, 2752], [2048, 2732]].some(([w, h]) => width === w && height === h);
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function verifyScreenshotPng(bytes, validSize) {
  assert.ok(bytes.length <= 40 * 1024 * 1024, 'PNG exceeds local size limit');
  const info = pngInfo(bytes);
  assert.ok(validSize(info.width, info.height), 'Unexpected screenshot dimensions');
  assert.equal(info.depth, 8, 'Expected 8-bit PNG');
  assert.equal(info.color, 2, 'Expected RGB PNG without alpha');
  let offset = 8, ended = false, sawData = false, dataEnded = false;
  const chunks = [];
  while (offset < bytes.length) {
    assert.ok(offset + 12 <= bytes.length, 'Truncated PNG chunk');
    const length = bytes.readUInt32BE(offset), type = bytes.toString('ascii', offset + 4, offset + 8);
    const end = offset + 12 + length;
    assert.ok(end <= bytes.length, 'Truncated PNG data');
    assert.equal(crc32(bytes.subarray(offset + 4, end - 4)), bytes.readUInt32BE(end - 4), 'PNG checksum mismatch');
    if (type === 'IHDR') {
      assert.equal(offset, 8, 'Duplicate PNG header');
      assert.equal(length, 13, 'Invalid PNG header');
      assert.deepEqual([...bytes.subarray(offset + 18, offset + 21)], [0, 0, 0], 'Expected noninterlaced PNG');
    } else if (type === 'tRNS') {
      assert.fail('PNG transparency is not allowed');
    } else if (type === 'IDAT') {
      assert.equal(dataEnded, false, 'Nonconsecutive PNG data');
      sawData = true;
      chunks.push(bytes.subarray(offset + 8, end - 4));
    } else {
      if (sawData) dataEnded = true;
      if (type === 'IEND') {
        assert.equal(length, 0, 'Invalid PNG end');
        assert.equal(end, bytes.length, 'Trailing PNG data');
        ended = true;
      }
    }
    offset = end;
  }
  assert.ok(ended && sawData, 'Missing PNG image data or end');
  const stride = 1 + info.width * 3, expected = stride * info.height;
  const pixels = inflateSync(Buffer.concat(chunks), { maxOutputLength: expected });
  assert.equal(pixels.length, expected, 'Invalid PNG pixel data length');
  for (let row = 0; row < info.height; row++) assert.ok(pixels[row * stride] <= 4, 'Invalid PNG row filter');
  return info;
}
function verifyAssets() {
  for (const [file, width, height] of [
    ['app-store-icon.png', 1024, 1024], ['google-play-icon.png', 512, 512],
    ['google-play-feature.png', 1024, 500],
  ]) {
    const info = file === 'google-play-icon.png'
      ? pngInfo(fs.readFileSync(path.join(store, file)))
      : rgbPng(path.join(store, file));
    assert.equal(info.depth, 8, file);
    if (file === 'google-play-icon.png') assert.ok([2, 6].includes(info.color), file);
    assert.equal(info.width, width, file);
    assert.equal(info.height, height, file);
  }
}
function verifyScreenshots(platform, storeRoot = store) {
  assert.ok(['ios', 'ipad', 'android'].includes(platform), 'Unknown screenshot platform');
  const dir = path.join(storeRoot, 'screenshots', platform);
  const files = fs.readdirSync(dir).filter(name => name.toLowerCase().endsWith('.png'));
  const [min, max] = platform === 'android' ? [2, 8] : [1, 10];
  assert.ok(files.length >= min && files.length <= max, platform + ' screenshot count');
  const sizeCheck = platform === 'android' ? validAndroidSize : platform === 'ipad' ? validIpadSize : validIosSize;
  let dimensions;
  for (const file of files) {
    const { width, height } = verifyScreenshotPng(fs.readFileSync(path.join(dir, file)), sizeCheck);
    if (platform !== 'android') {
      const size = width + 'x' + height;
      if (dimensions) assert.equal(size, dimensions, platform + ' screenshots must use one display size');
      dimensions = size;
    }
  }
}
if (require.main === module) {
  const flags = new Set(process.argv.slice(2));
  for (const flag of flags) assert.ok(['--require-screenshots', '--require-ios-screenshots', '--supports-ipad'].includes(flag), 'Unknown option: ' + flag);
  assert.ok(!flags.has('--supports-ipad') || flags.has('--require-screenshots') || flags.has('--require-ios-screenshots'), 'Use --supports-ipad with screenshot verification');
  verifyAssets();
  if (flags.has('--require-screenshots')) {
    verifyScreenshots('android');
  }
  if (flags.has('--require-screenshots') || flags.has('--require-ios-screenshots')) {
    verifyScreenshots('ios');
    if (flags.has('--supports-ipad')) verifyScreenshots('ipad');
  }
  console.log('Store asset checks passed' + (flags.has('--require-screenshots') || flags.has('--require-ios-screenshots') ? ' including requested screenshots.' : '. Screenshots not checked.'));
}
module.exports = { pngInfo, validAndroidSize, validIosSize, validIpadSize, verifyScreenshotPng, verifyScreenshots, verifyAssets };
