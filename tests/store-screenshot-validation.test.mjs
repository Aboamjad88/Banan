import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { validIosSize, validIpadSize, verifyScreenshotPng, verifyScreenshots } = require('../mobile/scripts/verify-store-assets.cjs');

function chunk(type, data) {
  const tag = Buffer.from(type), body = Buffer.concat([tag, data]);
  let crc = 0xffffffff;
  for (const byte of body) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  const length = Buffer.alloc(4), checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, body, checksum]);
}

function png(width, height, { color = 2, filter = 0, transparent = false } = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = color;
  const stride = width * (color === 6 ? 4 : 3) + 1;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) pixels[y * stride] = filter;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    ...(transparent ? [chunk('tRNS', Buffer.alloc(6))] : []), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

test('Apple phone and 13-inch iPad portrait sizes', () => {
  for (const [w, h] of [[1206, 2622], [1320, 2868], [1242, 2688], [1284, 2778]]) assert.ok(validIosSize(w, h));
  assert.ok(validIpadSize(2064, 2752));
  assert.ok(validIpadSize(2048, 2732));
  assert.equal(validIpadSize(1668, 2388), false);
  assert.equal(validIosSize(1206, 2621), false);
});

test('checks complete PNG data, checksums and transparency', () => {
  const small = (w, h) => w === 2 && h === 3;
  const good = png(2, 3);
  assert.equal(verifyScreenshotPng(good, small).width, 2);
  const corrupt = Buffer.from(good); corrupt[corrupt.length - 1] ^= 1;
  for (const bad of [good.subarray(0, -1), corrupt, png(2, 3, { color: 6 }),
    png(2, 3, { transparent: true }), png(2, 3, { filter: 5 })]) {
    assert.throws(() => verifyScreenshotPng(bad, small));
  }
});

test('iPhone and iPad sets can be checked separately and must use one size per set', () => {
  const root = mkdtempSync(join(tmpdir(), 'banana-screens-'));
  try {
    const ios = join(root, 'screenshots', 'ios');
    mkdirSync(ios, { recursive: true });
    writeFileSync(join(ios, '01.png'), png(1206, 2622));
    verifyScreenshots('ios', root);
    assert.throws(() => verifyScreenshots('ipad', root));
    writeFileSync(join(ios, '02.png'), png(1179, 2556));
    assert.throws(() => verifyScreenshots('ios', root), /one display size/);
    const ipad = join(root, 'screenshots', 'ipad');
    mkdirSync(ipad);
    writeFileSync(join(ipad, '01.png'), png(2064, 2752));
    verifyScreenshots('ipad', root);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
