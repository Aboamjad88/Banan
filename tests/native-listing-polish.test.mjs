import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listingStatus, sellerReviewMessage } from '../mobile/src/listingStatus.js';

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
  assert.match(source, /if \(!valid\(\)\) return;\s+const thumbnails/);
});
test('detail carousel retains signed photo path and owner-only mutation guards', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /horizontal pagingEnabled/);
  assert.match(source, /signListingPhotos\(client, data.map/);
  assert.match(source, /if \(!backend \|\| !listing \|\| !userId \|\| !owner \|\| busy \|\| requestInFlight.current\) return/);
  assert.match(source, /if \(!client \|\| !listing \|\| !owner \|\| busy \|\| requestInFlight.current\) return/);
  assert.match(source, /status === 'ready' && listing/);
});

test('listing mutations synchronously exclude overlapping taps and ignore stale results', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  for (const name of ['markAvailability', 'toggleSaved', 'openChat', 'submitReport']) {
    const body = source.split(new RegExp('async function ' + name + '\\([^)]*\\) \\{'))[1].split('\n  }')[0];
    assert.match(body, /requestInFlight.current\) return/);
    assert.ok(body.indexOf('requestInFlight.current = true') < body.indexOf('await '), name);
    assert.match(body, /current === focus.current/);
    assert.match(body, /finally \{\s+requestInFlight.current = false;/);
  }
  const removal = source.split('function removeListing() {')[1].split('\n  }')[0];
  assert.match(removal, /current !== focus.current \|\| requestInFlight.current/);
});

test('seller review guidance never confuses inventory availability with moderation approval', () => {
  for (const sold of [true, false]) {
    const prefix = sold ? 'Marked sold.' : 'Not marked sold.';
    const pending = sellerReviewMessage({ banana_review_state: 'pending', sold });
    const declined = sellerReviewMessage({ banana_review_state: 'rejected', sold });
    const unknown = sellerReviewMessage({ banana_review_state: null, sold });
    assert.ok(pending.startsWith(prefix));
    assert.match(pending, /cannot see this listing until it is approved/);
    assert.ok(declined.startsWith(prefix));
    assert.match(declined, /request another review/);
    assert.ok(unknown.startsWith(prefix));
    assert.doesNotMatch(unknown, /declined/);
    assert.match(unknown, /Refresh/);
  }
  assert.equal(sellerReviewMessage({ banana_review_state: 'approved', sold: false }), null);
  assert.match(sellerReviewMessage({ banana_review_state: 'approved', sold: true }), /may still see it as sold/);
});
test('seller listing detail and cards show independent sold badge for pending or declined listings', () => {
  const badge = readFileSync(new URL('../mobile/src/ListingBadge.jsx', import.meta.url), 'utf8');
  const owner = readFileSync(new URL('../mobile/src/app/my-listings.jsx', import.meta.url), 'utf8');
  const detail = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(badge, /showAvailability && listing.sold && label !== 'Sold'/);
  assert.match(owner, /<ListingBadge listing=\{item\} showAvailability/);
  assert.match(detail, /showAvailability=\{owner\}/);
  assert.match(detail, /owner && sellerReviewMessage\(listing\)/);
});
