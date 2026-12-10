import assert from 'node:assert/strict';
import test from 'node:test';
import { postListing, updateOwnedListing } from '../mobile/src/listingApi.js';

const validInput = { title: 'Bike', description: 'Used', city: 'Bosaso', category: 'Bikes', price: 0 };
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xd9]).buffer;

function forbiddenClient() {
  const calls = [];
  const client = {
    auth: { getUser() { calls.push('auth'); throw Error('unexpected auth'); } },
    from() { calls.push('database'); throw Error('unexpected database'); },
    storage: { from() { calls.push('storage'); throw Error('unexpected storage'); } },
  };
  return { client, calls };
}

test('listing creation rejects invalid prices before authentication, database or storage', async () => {
  for (const price of [NaN, Infinity, -Infinity, -1, '100', null, undefined, {}, []]) {
    const { client, calls } = forbiddenClient();
    await assert.rejects(
      postListing(client, 'seller', 'listing1', { ...validInput, price }, [jpeg]),
      /Invalid listing price/,
      String(price),
    );
    assert.deepEqual(calls, []);
  }
});

test('listing updates reject invalid prices before authentication or database writes', async () => {
  for (const price of [NaN, Infinity, -Infinity, -0.01, '10', null, undefined, {}, []]) {
    const { client, calls } = forbiddenClient();
    await assert.rejects(
      updateOwnedListing(client, 'listing1', 'seller', { price }),
      /Invalid listing price/,
      String(price),
    );
    assert.deepEqual(calls, []);
  }
});

test('valid zero and positive prices pass validation and reach authentication', async () => {
  for (const price of [0, 0.01, 100]) {
    const create = forbiddenClient();
    await assert.rejects(postListing(create.client, 'seller', 'listing1', { ...validInput, price }, [jpeg]), /unexpected auth/);
    assert.deepEqual(create.calls, ['auth']);
    const update = forbiddenClient();
    await assert.rejects(updateOwnedListing(update.client, 'listing1', 'seller', { price }), /unexpected auth/);
    assert.deepEqual(update.calls, ['auth']);
  }
});

test('listing creation rejects unsafe seller IDs before authentication and storage writes', async () => {
  for (const seller of ['../other', 'seller/other', 'seller\\\\other', '%2e%2e', '', ' seller', 'seller?', 'x'.repeat(129), null, undefined]) {
    const { client, calls } = forbiddenClient();
    await assert.rejects(
      postListing(client, seller, 'listing1', validInput, [jpeg]),
      /Invalid listing seller ID/,
      String(seller),
    );
    assert.deepEqual(calls, []);
  }
});

test('safe seller IDs still proceed to authentication', async () => {
  for (const seller of ['seller', '123e4567-e89b-12d3-a456-426614174000', 'seller_1']) {
    const { client, calls } = forbiddenClient();
    await assert.rejects(postListing(client, seller, 'listing1', validInput, [jpeg]), /unexpected auth/);
    assert.deepEqual(calls, ['auth']);
  }
});
