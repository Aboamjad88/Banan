import assert from 'node:assert/strict';
import test from 'node:test';
import { updateOwnedListing, deleteOwnedListing } from '../mobile/src/listingApi.js';

function forbiddenClient() {
  const calls = [];
  return {
    calls,
    client: {
      auth: { getUser() { calls.push('auth'); throw Error('unexpected auth'); } },
      from() { calls.push('database'); throw Error('unexpected database'); },
    },
  };
}

test('listing edits and deletion reject unsafe seller IDs before authentication or writes', async () => {
  for (const seller of ['../other', 'seller/other', 'seller\\other', '%2e%2e', '', ' seller', 'seller?', 'x'.repeat(129), null, undefined, 42]) {
    for (const operation of [
      client => updateOwnedListing(client, 'listing1', seller, { sold: true }),
      client => deleteOwnedListing(client, 'listing1', seller),
    ]) {
      const { client, calls } = forbiddenClient();
      await assert.rejects(operation(client), /Invalid listing seller ID/, String(seller));
      assert.deepEqual(calls, [], String(seller));
    }
  }
});

test('canonical seller IDs proceed to authentication for listing edits and deletion', async () => {
  for (const seller of ['seller', '123e4567-e89b-12d3-a456-426614174000', 'seller_1']) {
    for (const operation of [
      client => updateOwnedListing(client, 'listing1', seller, { sold: true }),
      client => deleteOwnedListing(client, 'listing1', seller),
    ]) {
      const { client, calls } = forbiddenClient();
      await assert.rejects(operation(client), /unexpected auth/);
      assert.deepEqual(calls, ['auth']);
    }
  }
});
