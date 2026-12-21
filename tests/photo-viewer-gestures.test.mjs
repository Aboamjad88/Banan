import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIT_PHOTO, MAX_PHOTO_ZOOM, constrainPhoto, fitPhoto, photoSwipeStep, zoomPhotoAt,
} from '../mobile/src/galleryViewport.js';

const viewport = { width: 400, height: 800 };
const fitted = { width: 400, height: 200 };

test('photos fit the available space without cropping or stretching', () => {
  assert.deepEqual(fitPhoto(viewport, { width: 1200, height: 600 }), fitted);
  assert.deepEqual(fitPhoto(viewport, { width: 600, height: 1200 }), { width: 400, height: 800 });
  assert.deepEqual(fitPhoto(viewport, { width: 0, height: 0 }), viewport);
  assert.deepEqual(fitPhoto({ width: 0, height: 800 }, fitted), { width: 0, height: 0 });
});

test('zoom and pan stay within the photo and reset at fit scale', () => {
  assert.deepEqual(constrainPhoto({ scale: 1, x: 200, y: -200 }, viewport, fitted), FIT_PHOTO);
  assert.deepEqual(constrainPhoto({ scale: 2, x: 500, y: 500 }, viewport, fitted), { scale: 2, x: 200, y: 0 });
  assert.deepEqual(constrainPhoto({ scale: 99, x: -900, y: 900 }, viewport, fitted),
    { scale: MAX_PHOTO_ZOOM, x: -600, y: 0 });
  assert.deepEqual(constrainPhoto({ scale: NaN, x: 0, y: 0 }, viewport, fitted), FIT_PHOTO);
});

test('pinching keeps the point under the fingers stable and follows their movement', () => {
  assert.deepEqual(zoomPhotoAt(FIT_PHOTO, 2, { x: 300, y: 400 }, { x: 300, y: 400 }, viewport, fitted),
    { scale: 2, x: -100, y: 0 });
  assert.deepEqual(zoomPhotoAt(FIT_PHOTO, 2, { x: 300, y: 400 }, { x: 320, y: 400 }, viewport, fitted),
    { scale: 2, x: -80, y: 0 });
  assert.deepEqual(zoomPhotoAt({ scale: 2, x: -100, y: 0 }, 1, { x: 300, y: 400 }, { x: 300, y: 400 }, viewport, fitted), FIT_PHOTO);
});

test('swipes require a deliberate horizontal gesture', () => {
  assert.equal(photoSwipeStep(-60, 10), 1);
  assert.equal(photoSwipeStep(60, -10), -1);
  assert.equal(photoSwipeStep(30, 0), 0);
  assert.equal(photoSwipeStep(60, 80), 0);
  assert.equal(photoSwipeStep(Infinity, 0), 0);
});
