import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listingStatus } from '../mobile/src/listingStatus.js';

test('pending and declined moderation status take precedence over sold', () => {
  for (const sold of [false, true]) {
    assert.equal(listingStatus({ banana_review_state: 'pending', sold }).label, 'Pending review');
    assert.equal(listingStatus({ banana_review_state: 'rejected', sold }).label, 'Declined');
  }
});
test('approved listings distinguish sold and approved; unknown status never displays approval', () => {
  assert.equal(listingStatus({ banana_review_state: 'approved', sold: false }).label, 'Approved');
  assert.equal(listingStatus({ banana_review_state: 'approved', sold: true }).label, 'Sold');
  assert.equal(listingStatus({ banana_review_state: null, sold: false }).label, 'Unavailable');
});
test('owner cards scope thumbnail lookup to loaded owner listing IDs and use signed photo access', () => {
  const source = readFileSync(new URL('../mobile/src/app/my-listings.jsx', import.meta.url), 'utf8');
  assert.match(source, /<Listings key=\{userId\}/);
  assert.ok(source.includes(".eq('seller_id', userId).eq('banana_published', true)"));
  assert.ok(source.includes(".in('listing_id', loaded.map(item => item.id)).eq('position', 0)"));
  assert.match(source, /signListingPhotos\(client, photos.data.map/);
  assert.match(source, /if \(!current\) return;\s+const thumbnails/);
});
test('detail carousel retains signed photo path and owner-only mutation guards', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /horizontal pagingEnabled/);
  assert.match(source, /signListingPhotos\(client, data.map/);
  assert.match(source, /if \(!backend \|\| !listing \|\| !userId \|\| !owner \|\| busy\) return/);
  assert.match(source, /if \(!client \|\| !listing \|\| !owner \|\| busy\) return/);
  assert.match(source, /status === 'ready' && listing/);
});
