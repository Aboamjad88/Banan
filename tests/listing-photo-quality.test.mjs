import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listingPhotoResize, LISTING_PHOTO_MAX_EDGE, LISTING_PHOTO_JPEG_QUALITY } from '../mobile/src/listingPhotoQuality.js';

test('new listing photos retain more detail at a bounded 2048 pixel edge and 88 percent JPEG quality', () => {
  assert.equal(LISTING_PHOTO_MAX_EDGE, 2048);
  assert.equal(LISTING_PHOTO_JPEG_QUALITY, 0.88);
  assert.deepEqual(listingPhotoResize(4032, 3024), { width: 2048 });
  assert.deepEqual(listingPhotoResize(3024, 4032), { height: 2048 });
  assert.deepEqual(listingPhotoResize(3000, 3000), { width: 2048 });
  assert.deepEqual(listingPhotoResize(1000, 5000), { height: 2048 });
});

test('smaller photos never upscale and invalid dimensions cannot bypass the policy', () => {
  for (const [width, height] of [[1280, 720], [2048, 2048], [500, 700], [1, 1]]) {
    assert.equal(listingPhotoResize(width, height), null);
  }
  for (const [width, height] of [[0, 100], [100, -1], [NaN, 40], [40, Infinity]]) {
    assert.throws(() => listingPhotoResize(width, height), /Invalid listing photo dimensions/);
  }
});

test('sell form uses bounded resize and JPEG conversion without bypassing upload validation', () => {
  const sell = readFileSync(new URL('../mobile/src/app/sell.jsx', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../mobile/src/listingApi.js', import.meta.url), 'utf8');
  assert.match(sell, /listingPhotoResize\(photo.width, photo.height\)/);
  assert.match(sell, /if \(resize\) context.resize\(resize\)/);
  assert.match(sell, /compress: LISTING_PHOTO_JPEG_QUALITY, format: SaveFormat.JPEG/);
  assert.match(sell, /postListing\(backend, seller, attemptId, input, imageBytes\)/);
  assert.match(api, /maxPhotoBytes = 20 \* 1024 \* 1024/);
  assert.match(api, /view\[0\] !== 0xff/);
});
