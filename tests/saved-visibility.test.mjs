import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('saved listings use the same public visibility restrictions as browsing', async () => {
  for (const path of ['index.jsx', 'saved.jsx']) {
    const source = await readFile(new URL('../mobile/src/app/' + path, import.meta.url), 'utf8');
    for (const filter of [".eq('banana_published', true)", ".eq('banana_review_state', 'approved')", ".eq('hidden', false)"]) {
      assert(source.includes(filter), path + ' missing ' + filter);
    }
  }
});

test('saved listings clear stale results after a failed refresh', async () => {
  const source = await readFile(new URL('../mobile/src/app/saved.jsx', import.meta.url), 'utf8');
  assert.match(source, /catch\s*\{\s*if \(valid\(\)\)\s*\{\s*setListings\(\[\]\)/);
});

test('saved listings page favorites before fetching only visible listing IDs', async () => {
  const source = await readFile(new URL('../mobile/src/app/saved.jsx', import.meta.url), 'utf8');
  assert.match(source, /\.eq\('user_id', userId\)\s*\.order\('listing_id'\)\.range\(start, end\)/);
  assert.match(source, /const result = listingPage\(favorites.data\)/);
  assert.match(source, /\.in\('id', ids\)/);
  assert.match(source, /setHasOlder\(result.hasOlder\)/);
  assert.match(source, /hasOlder && !refreshing/);
  assert.match(source, /results = ids.flatMap/);
});

test('saved and owner screens invalidate private data and late photo responses when hidden', async () => {
  for (const path of ['saved.jsx', 'my-listings.jsx']) {
    const source = await readFile(new URL('../mobile/src/app/' + path, import.meta.url), 'utf8');
    assert.match(source, /usePrivateView\(hide, reload\)/);
    assert.match(source, /const valid = \(\) => current && isPrivateViewCurrent\(gate.current, epoch\)/);
    assert.match(source, /const hide = useCallback\(\(\) => \{\s*set(?:Listings|Items)\(\[\]\)/);
    assert.match(source, /if \(!gate.current.active\) return|if \(!client \|\| !gate.current.active\) return/);
  }
});

test('saved listing cover photos are optional, scoped to visible results, and discard late responses', async () => {
  const source = await readFile(new URL('../mobile/src/app/saved.jsx', import.meta.url), 'utf8');
  assert.match(source, /loaded = results/);
  assert.ok(source.includes(".in('listing_id', loaded.map(item => item.id)).eq('position', 0)"));
  assert.match(source, /signListingPhotos\(client, photos.data.map/);
  assert.match(source, /if \(!valid\(\)\) return;\s+const thumbnails/);
  assert.match(source, /if \(valid\(\)\) setListings\(loaded.map\(item => \(\{ ...item, photoStatus: 'unavailable' \}\)\)\)/);
  assert.match(source, /coverPhotoLabel\(photoStatus, failed\)/);
});

test('saved page changes clear prior private results and cannot skip pages on rapid taps', async () => {
  const source = await readFile(new URL('../mobile/src/app/saved.jsx', import.meta.url), 'utf8');
  assert.match(source, /function changePage\(target\) \{[\s\S]*?setListings\(\[\]\);[\s\S]*?setPage\(target\)/);
  assert.match(source, /onPress=\{\(\) => changePage\(page \+ 1\)\}/);
  assert.doesNotMatch(source, /setPage\(value =>/);
});
