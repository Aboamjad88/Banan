import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { pngInfo, validAndroidSize, validIosSize, verifyAssets } = require('../mobile/scripts/verify-store-assets.cjs');

test('prepared store icons and feature graphic have correct RGB PNG dimensions', verifyAssets);
test('screenshot dimensions reject invalid sizes', () => {
  assert.equal(validAndroidSize(1080, 1920), true);
  assert.equal(validAndroidSize(320, 3840), false);
  assert.equal(validAndroidSize(319, 600), false);
  assert.equal(validIosSize(1206, 2622), true);
  assert.equal(validIosSize(1206, 2621), false);
  assert.throws(() => pngInfo(Buffer.from('not a png')));
});
