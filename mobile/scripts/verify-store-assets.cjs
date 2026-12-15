// Offline validation for prepared store assets and optional captured screenshots.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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
  const sizes = [[1206, 2622], [1179, 2556], [1320, 2868], [1290, 2796], [1260, 2736]];
  return sizes.some(([w, h]) => width === w && height === h);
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
function verifyScreenshots(platform) {
  const dir = path.join(store, 'screenshots', platform);
  const files = fs.readdirSync(dir).filter(name => name.toLowerCase().endsWith('.png'));
  const [min, max] = platform === 'android' ? [2, 8] : [1, 10];
  assert.ok(files.length >= min && files.length <= max, platform + ' screenshot count');
  for (const file of files) {
    const { width, height } = rgbPng(path.join(dir, file));
    assert.ok((platform === 'android' ? validAndroidSize : validIosSize)(width, height), platform + ' screenshot size: ' + file);
  }
}
if (require.main === module) {
  verifyAssets();
  if (process.argv.includes('--require-screenshots')) {
    verifyScreenshots('android');
    verifyScreenshots('ios');
  }
  console.log('Store asset checks passed' + (process.argv.includes('--require-screenshots') ? ' including screenshots.' : '. Screenshots not checked.'));
}
module.exports = { pngInfo, validAndroidSize, validIosSize, verifyAssets };
