import assert from 'node:assert/strict';
import test from 'node:test';
import { updateOwnedListing } from '../mobile/src/listingApi.js';

test('native listing edits reject privileged fields before contacting the database', async () => {
  const client = { from() { throw new Error('Unexpected database access'); } };
  for (const values of [
    null, undefined, {}, [], { seller_id: 'other' },
    { banana_review_state: 'approved' }, { banana_published: true },
    { id: 'another-listing' }, { photo_count: 0 },
    { sold: true, seller_id: 'other' },
  ]) {
    await assert.rejects(
      updateOwnedListing(client, 'listing', 'seller', values),
      /Invalid listing update fields/,
    );
  }
});

test('native listing edits preserve allowed fields and owner scoping', async () => {
  const updates = [];
  const filters = [];
  const client = {
    auth: { async getUser() { return { data: { user: { id: 'seller' } }, error: null }; } },
    from(table) {
      assert.equal(table, 'listings');
      return {
        update(values) {
          updates.push(values);
          return {
            eq(field, value) {
              filters.push([field, value]);
              return this;
            },
            select(fields) {
              assert.equal(fields, 'id,sold');
              return this;
            },
            async maybeSingle() { return { data: { id: 'listing', sold: true }, error: null }; },
          };
        },
      };
    },
  };
  const values = { title: 'New title', price: 12, sold: true };
  const result = await updateOwnedListing(client, 'listing', 'seller', values);
  assert.deepEqual(updates, [values]);
  assert.deepEqual(filters, [['id', 'listing'], ['seller_id', 'seller']]);
  assert.deepEqual(result, { id: 'listing', sold: true });
});


test('native listing edits reject impersonation and signed-out sessions before database writes', async () => {
  let writes = 0;
  const client = {
    auth: { async getUser() { return { data: { user: { id: 'different-seller' } }, error: null }; } },
    from() { writes++; throw new Error('Unexpected database write'); },
  };
  await assert.rejects(updateOwnedListing(client, 'listing', 'seller', { sold: true }),
    /Listing seller does not match authenticated user/);
  client.auth.getUser = async () => ({ data: { user: null }, error: null });
  await assert.rejects(updateOwnedListing(client, 'listing', 'seller', { title: 'Bike' }),
    /Listing seller does not match authenticated user/);
  const authError = new Error('Authentication unavailable');
  client.auth.getUser = async () => ({ data: null, error: authError });
  await assert.rejects(updateOwnedListing(client, 'listing', 'seller', { price: 10 }),
    error => error === authError);
  assert.equal(writes, 0);
});


test('native listing rejects malformed sold values before authentication or writes', async () => {
  const client = {
    auth: { getUser() { throw new Error('Unexpected auth access'); } },
    from() { throw new Error('Unexpected database access'); },
  };
  for (const sold of ['true', 'false', 1, 0, null, undefined, {}, []]) {
    await assert.rejects(
      updateOwnedListing(client, 'listing', 'seller', { sold }),
      /Invalid listing update fields/,
    );
  }
});
