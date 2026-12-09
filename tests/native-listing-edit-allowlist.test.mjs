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
