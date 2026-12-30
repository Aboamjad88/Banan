import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { postListing, checkListingPublication, ListingPublicationUnconfirmed } from '../mobile/src/listingApi.js';

const input = { title: 'Phone', description: 'Used', city: 'Bosaso', category: 'Electronics', price: 100 };
const photos = [Uint8Array.from([255, 216, 255, 224, 255, 217]).buffer];

function fixture({ outcome, cleanupFails = false, user = 'seller' }) {
  const calls = [];
  const client = {
    auth: { async getUser() { return { data: { user: { id: user } } }; } },
    from(table) {
      assert.equal(table, 'listings');
      return {
        async insert() { calls.push('insert'); return {}; },
        delete() {
          calls.push('cleanup');
          const filters = [];
          return { eq(key, value) {
            filters.push([key, value]);
            if (filters.length < 3) return this;
            assert.deepEqual(filters, [['id', 'listing'], ['seller_id', 'seller'], ['banana_published', false]]);
            if (cleanupFails) throw new Error('offline');
            return Promise.resolve({});
          } };
        },
        select(fields) {
          assert.equal(fields, 'id,banana_published');
          calls.push('check');
          const filters = [];
          return { eq(key, value) { filters.push([key, value]); return this; },
            async maybeSingle() {
              assert.deepEqual(filters, [['id', 'listing'], ['seller_id', 'seller']]);
              return outcome;
            } };
        },
      };
    },
    storage: { from() { return { async upload() { calls.push('upload'); return {}; } }; } },
    async rpc() { calls.push('publish'); throw new Error('lost publication response'); },
  };
  return { client, calls };
}

test('lost publish response recovers confirmed listing even when draft cleanup fails', async () => {
  const { client, calls } = fixture({ cleanupFails: true, outcome: { data: { id: 'listing', banana_published: true } } });
  assert.equal(await postListing(client, 'seller', 'listing', input, photos), 'listing');
  assert.deepEqual(calls, ['insert', 'upload', 'publish', 'cleanup', 'check']);
});

test('unknown, malformed or unfinished publication prevents automatic re-post', async () => {
  for (const outcome of [{ error: new Error('offline') }, { data: { id: 'listing', banana_published: false } }, { data: { id: 'different', banana_published: true } }, { data: undefined }]) {
    const { client } = fixture({ outcome });
    await assert.rejects(postListing(client, 'seller', 'listing', input, photos), ListingPublicationUnconfirmed);
  }
});

test('a confirmed missing listing preserves the original save failure', async () => {
  const { client } = fixture({ outcome: { data: null } });
  await assert.rejects(postListing(client, 'seller', 'listing', input, photos), /lost publication response/);
});

test('status check is owner scoped and performs no writes or uploads', async () => {
  for (const [data, expected] of [[null, 'missing'], [{ id: 'listing', banana_published: true }, 'published'], [{ id: 'listing', banana_published: false }, 'draft']]) {
    const { client, calls } = fixture({ outcome: { data } });
    assert.equal(await checkListingPublication(client, 'seller', 'listing'), expected);
    assert.deepEqual(calls, ['check']);
  }
  const { client, calls } = fixture({ user: 'other', outcome: { data: null } });
  await assert.rejects(checkListingPublication(client, 'seller', 'listing'), /authenticated user/);
  await assert.rejects(checkListingPublication(client, 'seller', '../listing'), /Invalid listing identity/);
  assert.deepEqual(calls, []);
});

test('sell form checks the same attempt instead of starting a fresh upload while unresolved', () => {
  const source = readFileSync(new URL('../mobile/src/app/sell.jsx', import.meta.url), 'utf8');
  assert.ok(source.indexOf('if (unconfirmedId.current)') < source.indexOf('attemptId = randomUUID()'));
  assert.match(source, /checkListingPublication\(backend, seller, previousId\)/);
  assert.match(source, /unconfirmedId.current = attemptId/);
  assert.match(source, /unconfirmed \? t\("Check listing status"\)/);
});
