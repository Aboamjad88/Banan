import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { observeListingExtra } from '../mobile/src/listingExtras.js';

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('listing photos and favorite load independently in either order', async () => {
  for (const first of ['photos', 'favorite']) {
    const requests = { photos: deferred(), favorite: deferred() };
    const events = [];
    const observe = name => observeListingExtra(requests[name].promise, () => true,
      result => events.push([name, result]), () => events.push([name, 'error']));
    const pending = { photos: observe('photos'), favorite: observe('favorite') };
    requests[first].resolve('ready');
    await pending[first];
    assert.deepEqual(events, [[first, 'ready']]);
    const second = first === 'photos' ? 'favorite' : 'photos';
    requests[second].resolve('ready');
    await pending[second];
    assert.deepEqual(events, [[first, 'ready'], [second, 'ready']]);
  }
});

test('optional metadata failure does not suppress the other result', async () => {
  const events = [];
  await Promise.all([
    observeListingExtra(Promise.reject(new Error('unavailable')), () => true, () => assert.fail(), () => events.push('photo error')),
    observeListingExtra(Promise.resolve(true), () => true, result => events.push(result), () => assert.fail()),
  ]);
  assert.deepEqual(events, ['photo error', true]);
});

test('stale listing responses cannot update the current session or screen', async () => {
  let current = true;
  const request = deferred();
  const pending = observeListingExtra(request.promise, () => current, () => assert.fail(), () => assert.fail());
  current = false;
  request.resolve('old result');
  await pending;
  await observeListingExtra(Promise.reject(new Error('old failure')), () => current, () => assert.fail(), () => assert.fail());
});

test('listing detail observes both requests and offers retry for image render failures', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /observeListingExtra\(photos, isCurrent/);
  assert.match(source, /observeListingExtra\(favorite, isCurrent/);
  assert.match(source, /failed.includes\(url\).*Retry photos/);
  assert.match(source, /onRetry=\{\(\) => setRequest\(value => value \+ 1\)\}/);
});
