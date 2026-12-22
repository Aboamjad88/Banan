import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listingPhotoResize, LISTING_PHOTO_MAX_EDGE, LISTING_PHOTO_JPEG_QUALITY, LISTING_PHOTO_MAX_BYTES, prepareListingPhoto, ListingPhotoPreparationError } from '../mobile/src/listingPhotoQuality.js';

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
  assert.match(sell, /prepareListingPhoto\(photo.width, photo.height,/);
  assert.match(sell, /if \(resize\) context.resize\(resize\)/);
  assert.match(sell, /compress: quality, format: SaveFormat.JPEG/);
  assert.match(sell, /postListing\(backend, seller, attemptId, input, imageBytes,/);
  assert.match(api, /bytes.byteLength > LISTING_PHOTO_MAX_BYTES/);
  assert.match(api, /!hasListingJpegSignature\(bytes\)/);
  assert.match(sell, /if \(!prepared \|\| !active.current\) return/);
  assert.match(sell, /image.release\(\)/);
  assert.match(sell, /context.release\(\)/);
  assert.ok(sell.indexOf('imageBytes.push(prepared)') < sell.indexOf('attemptId = randomUUID()'));
});

const jpeg = size => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff]);
  bytes.set([0xff, 0xd9], size-2);
  return bytes.buffer;
};

test('photo encoding keeps existing 2048px and 88 percent quality when it fits exactly', async () => {
  assert.equal(LISTING_PHOTO_MAX_BYTES, 1024 * 1024);
  const calls = [];
  const bytes = jpeg(LISTING_PHOTO_MAX_BYTES);
  const result = await prepareListingPhoto(4032, 3024, async (resize, quality) => {
    calls.push({resize,quality}); return bytes;
  });
  assert.equal(result, bytes);
  assert.deepEqual(calls,[{resize:{width:2048},quality:0.88}]);
});

test('oversized JPEG falls back until a compliant result while preserving aspect ratio', async () => {
  const calls=[];
  const sizes=[LISTING_PHOTO_MAX_BYTES+1,LISTING_PHOTO_MAX_BYTES+10,LISTING_PHOTO_MAX_BYTES];
  const result=await prepareListingPhoto(3024,4032,async(resize,quality)=>{
    calls.push({resize,quality});
    return jpeg(sizes[calls.length-1]);
  });
  assert.equal(result.byteLength,LISTING_PHOTO_MAX_BYTES);
  assert.deepEqual(calls,[
    {resize:{height:2048},quality:0.88},
    {resize:{height:2048},quality:0.75},
    {resize:{height:1600},quality:0.72}
  ]);
});

test('fallback never upscales a small image and fails with a clear error after six attempts', async () => {
  const calls=[];
  await assert.rejects(prepareListingPhoto(400,600,async(resize,quality)=>{
    calls.push({resize,quality});
    return jpeg(LISTING_PHOTO_MAX_BYTES+1);
  }),error=>error instanceof ListingPhotoPreparationError && /still too large/.test(error.message));
  assert.equal(calls.length,6);
  for(const call of calls) assert.equal(call.resize,null);
});

test('encoding failures and invalid JPEG output do not retry or accept bytes', async () => {
  for(const output of [null,new ArrayBuffer(0),new Uint8Array([0xff,0xd8,0xff,0xff,0xd9]).buffer.slice(0,4)]) {
    let count=0;
    await assert.rejects(prepareListingPhoto(1000,1000,async()=>{
      count++;return output;
    }),/Could not prepare a JPEG photo/);
    assert.equal(count,1);
  }
  let count=0;
  await assert.rejects(prepareListingPhoto(1000,1000,async()=>{
    count++;throw Error('native exception');
  }),/Could not prepare a photo/);
  assert.equal(count,1);
});

test('dismissing the screen stops preparation before or between encode attempts', async () => {
  let count=0,active=false;
  assert.equal(await prepareListingPhoto(1000,1000,async()=>{
    count++;return jpeg(6);
  },()=>active),null);
  assert.equal(count,0);
  active=true;
  assert.equal(await prepareListingPhoto(4032,3024,async()=>{
    count++; active=false;return jpeg(LISTING_PHOTO_MAX_BYTES+1);
  },()=>active),null);
  assert.equal(count,1);
});

test('invalid dimensions prevent the encoder from allocating a native image', async () => {
  let count=0;
  await assert.rejects(prepareListingPhoto(0,100,async()=>{count++;return jpeg(6)}),/Could not prepare a photo/);
  assert.equal(count,0);
});
