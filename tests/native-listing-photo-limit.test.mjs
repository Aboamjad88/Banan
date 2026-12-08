import assert from 'node:assert/strict';
import test from 'node:test';
import { postListing } from '../mobile/src/listingApi.js';

test('native listing rejects more than four photos before any database or storage side effects', async () => {
  const client = {
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  await assert.rejects(
    postListing(client, 'seller', 'listing', { title: 'Test' }, Array(5).fill(new ArrayBuffer(0))),
    /at most four photos/,
  );
});

test('native listing rejects non-array photo input before creating a draft', async () => {
  const client = { from() { throw new Error('Unexpected database access'); } };
  await assert.rejects(
    postListing(client, 'seller', 'listing', { title: 'Test' }, null),
    /at most four photos/,
  );
});
