import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteOwnedListing } from '../mobile/src/listingApi.js';

function makeClient(authenticatedId = 'seller') {
  const calls = [];
  const query = {
    delete() { calls.push('delete'); return this; },
    eq(field, value) { calls.push(['eq', field, value]); return this; },
    select(fields) { calls.push(['select', fields]); return this; },
    maybeSingle() { return { data: { id: 'listing' }, error: null }; },
  };
  return {
    calls,
    auth: { getUser: async () => ({ data: { user: authenticatedId ? { id: authenticatedId } : null }, error: null }) },
    from(table) { calls.push(['from', table]); return query; },
  };
}

test('only the authenticated seller may delete a native listing', async () => {
  const client = makeClient();
  await deleteOwnedListing(client, 'listing', 'seller');
  assert.deepEqual(client.calls, [
    ['from', 'listings'], 'delete', ['eq', 'id', 'listing'],
    ['eq', 'seller_id', 'seller'], ['select', 'id'],
  ]);
});

test('spoofed seller and signed-out sessions never issue deletion', async () => {
  for (const id of ['other-seller', null]) {
    const client = makeClient(id);
    await assert.rejects(deleteOwnedListing(client, 'listing', 'seller'), /Listing seller does not match authenticated user/);
    assert.deepEqual(client.calls, []);
  }
});

test('authentication errors prevent deletion and propagate', async () => {
  const client = makeClient();
  const failure = new Error('Authentication unavailable');
  client.auth.getUser = async () => ({ data: null, error: failure });
  await assert.rejects(deleteOwnedListing(client, 'listing', 'seller'), error => error === failure);
  assert.deepEqual(client.calls, []);
});
