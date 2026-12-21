import assert from 'node:assert/strict';
import test from 'node:test';
import { postListing } from '../mobile/src/listingApi.js';

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xd9]).buffer;

test('native listing creation rejects privileged fields before any database or storage access', async () => {
  const client = {
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  for (const input of [
    null, undefined, [], {},
    { seller_id: 'attacker' }, { banana_published: true },
    { banana_review_state: 'approved' }, { id: 'other' },
    { photo_count: 99 }, { sold: true },
    { title: 'Legitimate title', seller_id: 'attacker' },
    { title: 'Legitimate title', banana_published: true },
  ]) {
    await assert.rejects(
      postListing(client, 'seller', 'listing', input, [jpeg]),
      /Invalid listing creation fields/,
    );
  }
});

test('native listing creation accepts editable fields but forces ownership and unpublished draft state', async () => {
  const fields = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Transport', price: 25 };
  let inserted;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'seller' } }, error: null }) },
    from(table) {
      assert.equal(table, 'listings');
      return {
        insert(row) { inserted = row; return Promise.resolve({ error: null }); },
      };
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'photos');
        return {
          async upload(path, bytes, options) {
            assert.equal(path, 'seller/listing/0.jpg');
            assert.equal(bytes, jpeg);
            assert.equal(options.upsert, false);
            return { error: null };
          },
        };
      },
    },
    async rpc(name, args) {
      assert.equal(name, 'banana_publish_native_listing');
      assert.deepEqual(args, { p_id: 'listing', p_photo_count: 1 });
      return { data: 'listing', error: null };
    },
  };
  assert.equal(await postListing(client, 'seller', 'listing', fields, [jpeg]), 'listing');
  assert.deepEqual(inserted, { ...fields, id: 'listing', seller_id: 'seller', banana_published: false });
});


test('native listing creation rejects impersonation and signed-out sessions before writing', async () => {
  const fields = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Transport', price: 25 };
  for (const authenticatedId of ['another-seller', null]) {
    const client = {
      auth: { getUser: async () => ({ data: { user: authenticatedId ? { id: authenticatedId } : null }, error: null }) },
      from() { throw new Error('Unexpected database access'); },
      storage: { from() { throw new Error('Unexpected storage access'); } },
      rpc() { throw new Error('Unexpected publication'); },
    };
    await assert.rejects(postListing(client, 'seller', 'listing', fields, [jpeg]),
      /Listing seller does not match authenticated user/);
  }
});

test('native listing creation propagates authentication failure without writing', async () => {
  const failure = new Error('Authentication unavailable');
  const client = {
    auth: { getUser: async () => ({ data: null, error: failure }) },
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  const fields = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Transport', price: 25 };
  await assert.rejects(postListing(client, 'seller', 'listing', fields, [jpeg]), error => error === failure);
});

test('native listing creation rejects unsafe object-key IDs before database or storage access', async () => {
  const client = {
    auth: { getUser() { throw new Error('Unexpected authentication access'); } },
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  const fields = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Transport', price: 25 };
  for (const id of ['a'.repeat(129), '', '../other', 'other/listing', 'other\\\\listing', 'a%2Fb', 'a?b', 'a#b', 'a b', 'a\\u0000b', null, 123]) {
    await assert.rejects(postListing(client, 'seller', id, fields, [jpeg]), /Invalid listing ID/);
  }
});


test('native listing creation permits a bounded canonical ID', async () => {
  const id = 'a'.repeat(128);
  const fields = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Transport', price: 25 };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'seller' } }, error: null }) },
    from() { return { insert: async row => { assert.equal(row.id, id); return { error: null }; } }; },
    storage: { from() { return { upload: async path => { assert.equal(path, `seller/${id}/0.jpg`); return { error: null }; } }; } },
    rpc: async () => ({ data: id, error: null }),
  };
  assert.equal(await postListing(client, 'seller', id, fields, [jpeg]), id);
});

test('listing progress reflects confirmed uploads and cannot disrupt publication', async () => {
  const events = [];
  const fields = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Vehicles', price: 25 };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'seller' } }, error: null }) },
    from() { return { insert: async () => ({ error: null }) }; },
    storage: { from() { return { upload: async path => { events.push(path); return { error: null }; } }; } },
    rpc: async () => { events.push('publish'); return { data: 'listing', error: null }; },
  };
  const result = await postListing(client, 'seller', 'listing', fields, [jpeg, jpeg], (stage, count, total) => {
    events.push([stage, count, total]);
    if (count === 1) throw new Error('Unmounted observer');
  });
  assert.equal(result, 'listing');
  assert.deepEqual(events, [['upload', 0, 2], 'seller/listing/0.jpg', ['upload', 1, 2],
    'seller/listing/1.jpg', ['upload', 2, 2], ['publish', 2, 2], 'publish']);
});

test('failed validation never emits a posting progress event', async () => {
  let called = false;
  await assert.rejects(postListing({}, 'seller', 'listing', { title: 'Bike', price: 25 }, [], () => { called = true; }), /between one and four/);
  assert.equal(called, false);
});
