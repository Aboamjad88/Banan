import assert from 'node:assert/strict';
import test from 'node:test';
import { updateOwnedListing, deleteOwnedListing } from '../mobile/src/listingApi.js';

test('listing edit and deletion reject malformed IDs before auth or database calls', async () => {
  const client = {
    auth: { getUser() { throw new Error('Unexpected auth access'); } },
    from() { throw new Error('Unexpected database access'); },
  };
  const invalid = ['', '../other', 'seller/listing', 'seller\\listing', 'a%2Fb',
    'a?b', 'a#b', 'a b', 'a'.repeat(129), null, 123];
  for (const id of invalid) {
    await assert.rejects(updateOwnedListing(client, id, 'seller', { title: 'Bike' }), /Invalid listing ID/);
    await assert.rejects(deleteOwnedListing(client, id, 'seller'), /Invalid listing ID/);
  }
});

test('valid canonical listing IDs proceed to authentication for both operations', async () => {
  let authenticated = 0;
  const client = {
    auth: { async getUser() { authenticated++; return { data: { user: { id: 'seller' } }, error: null }; } },
    from() { throw new Error('Reached database'); },
  };
  const id = 'a'.repeat(128);
  await assert.rejects(updateOwnedListing(client, id, 'seller', { title: 'Bike' }), /Reached database/);
  await assert.rejects(deleteOwnedListing(client, id, 'seller'), /Reached database/);
  assert.equal(authenticated, 2);
});
