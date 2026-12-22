import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { processPhotoCleanup } from '../supabase/functions/photo-cleanup/worker.mjs';

const root = new URL('../', import.meta.url);
const owner = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const ids = {
  one: '11111111-1111-1111-1111-111111111111',
  empty: '22222222-2222-2222-2222-222222222222',
  error: '33333333-3333-3333-3333-333333333333',
  offline: '44444444-4444-4444-4444-444444444444',
};
const photo = (kind, file = kind + '.jpg') => [owner, ids[kind], file].join('/');


test('worker handles success, missing photos, a storage error, and a rejected request', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const finishes = [];
  const removed = [];
  const status = await processPhotoCleanup({
    async rpc(name, args) {
      if (name === 'banana_claim_photo_cleanup') {
        return { data: [
          { listing_id: ids.one, attempt: 1, paths: [photo("one")] },
          { listing_id: ids.empty, attempt: 2, paths: [] },
          { listing_id: ids.error, attempt: 2, paths: [photo("error")] },
          { listing_id: ids.offline, attempt: 3, paths: [photo("offline")] },
        ] };
      }
      assert.equal(name, 'banana_finish_photo_cleanup');
      finishes.push(args);
      return {};
    },
    storage: { from(bucket) {
      assert.equal(bucket, 'photos');
      return { async remove([path]) {
        removed.push(path);
        if (path === photo("offline")) throw new Error('offline');
        return { error: path === photo("error") ? new Error('unavailable') : null };
      } };
    } },
  });

  assert.deepEqual(removed, [photo('one'), photo('error'), photo('offline')]);
  assert.deepEqual(status, { claimed: 4, retrying: 2 });
  assert.deepEqual(Object.fromEntries(finishes.map((job) => [
    job.p_listing_id, [job.p_attempt, job.p_retry],
  ])), { [ids.one]: [1, false], [ids.empty]: [2, false], [ids.error]: [2, true], [ids.offline]: [3, true] });
  assert.equal(logged.mock.callCount(), 2);
  assert.deepEqual(logged.mock.calls.map(call => call.arguments),
    [['Photo cleanup storage removal failed'], ['Photo cleanup storage removal failed']]);
});

test('worker surfaces a failed claim or finish so the lease can expire', async () => {
  await assert.rejects(processPhotoCleanup({
    async rpc() { return { error: new Error('claim unavailable') }; },
  }), /Could not claim photo cleanup jobs/);
  await assert.rejects(processPhotoCleanup({
    async rpc(name) {
      return name === 'banana_claim_photo_cleanup'
        ? { data: [{ listing_id: ids.one, attempt: 1, paths: [] }] }
        : { error: new Error('finish unavailable') };
    },
  }), /Could not record photo cleanup outcome/);
});

test('marketplace only shows success for a confirmed listing deletion', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  const [handler] = html.match(/function confirmDelete\(id\)\{[\s\S]*?\n\}/);
  for (const response of [{ data: { id: 'listing' } }, { data: null }, { error: new Error('denied') }]) {
    const toasts = [];
    const query = {
      delete() { return this; },
      eq() { return this; },
      select() { return this; },
      single() { return Promise.resolve(response); },
    };
    const run = new Function('toasts', 'query', `
      const UID = 'seller', document = { getElementById: () => null };
      const S = { listings: [{ id: 'listing' }] }, SB = { from: () => query };
      const byId = () => S.listings[0], isMine = () => true, closeConfirm = () => {};
      const toast = (message) => toasts.push(message), t = (key) => key, go = () => {};
      let confirmOpener;
      ${handler}
      confirmDelete('listing');
    `);
    run(toasts, query);
    await new Promise(setImmediate);
    assert.deepEqual(toasts, [response.data ? 'removed' : 'saveFail']);
  }
});

const validJob = () => ({ listing_id: ids.one, attempt: 1, paths: [photo('one')] });
const invalidBatches = [
  ['missing claim result', null],
  ['non-array claim result', { jobs: [] }],
  ['more than five jobs', Array.from({ length: 6 }, validJob)],
  ['duplicate listing', [validJob(), validJob()]],
  ['missing or malformed listing id', [{ ...validJob(), listing_id: 'not-a-uuid' }]],
  ['invalid attempt', [{ ...validJob(), attempt: 0 }]],
  ['fractional attempt', [{ ...validJob(), attempt: 1.5 }]],
  ['unsafe integer attempt', [{ ...validJob(), attempt: Number.MAX_SAFE_INTEGER + 1 }]],
  ['not an array of paths', [{ ...validJob(), paths: 'one.jpg' }]],
  ['too many paths', [{ ...validJob(), paths: Array.from({ length: 101 }, (_, i) => photo('one', i + '.jpg')) }]],
  ['duplicate path', [{ ...validJob(), paths: [photo('one'), photo('one')] }]],
  ['a different listing', [{ ...validJob(), paths: [photo('error')] }]],
  ['non-UUID owner', [{ ...validJob(), paths: ['owner/' + ids.one + '/0.jpg'] }]],
  ['mixed owner folders', [{ ...validJob(), paths: [photo('one'), other + '/' + ids.one + '/2.jpg'] }]],
  ['dot path segment', [{ ...validJob(), paths: [photo('one', '../other.jpg')] }]],
  ['empty filename', [{ ...validJob(), paths: [photo('one', '')] }]],
  ['empty path segment', [{ ...validJob(), paths: [photo('one', 'folder//other.jpg')] }]],
  ['non-string file path', [{ ...validJob(), paths: [undefined] }]],
  ['backslash path', [{ ...validJob(), paths: [photo('one', 'folder\\file.jpg')] }]],
  ['control character', [{ ...validJob(), paths: [photo('one', 'bad' + String.fromCharCode(0) + '.jpg')] }]],
  ['valid first job followed by invalid job', [validJob(), { listing_id: ids.error, attempt: 1, paths: [photo('offline')] }]],
];

for (const [description, jobs] of invalidBatches) {
  test('worker rejects ' + description + ' before storage or finish calls', async () => {
    const calls = [];
    const client = {
      async rpc(name) { calls.push(name); return { data: jobs }; },
      storage: { from() { calls.push('storage'); throw new Error('must not call'); } },
    };
    await assert.rejects(processPhotoCleanup(client), /Invalid photo cleanup (claims|paths)/);
    assert.deepEqual(calls, ['banana_claim_photo_cleanup']);
  });
}

test('worker accepts an empty claim batch without touching storage', async () => {
  const result = await processPhotoCleanup({
    async rpc(name) { assert.equal(name, 'banana_claim_photo_cleanup'); return { data: [] }; },
  });
  assert.deepEqual(result, { claimed: 0, retrying: 0 });
});

test('worker omits raw provider errors from its public failure', async () => {
  const secret = 'private-object-path-and-error';
  await assert.rejects(processPhotoCleanup({
    async rpc() { throw new Error(secret); },
  }), error => error.message === 'Could not claim photo cleanup jobs' && !error.cause);
  await assert.rejects(processPhotoCleanup({
    async rpc(name) {
      if (name === 'banana_claim_photo_cleanup') return { data: [{ ...validJob(), paths: [] }] };
      throw new Error(secret);
    },
  }), error => error.message === 'Could not record photo cleanup outcome' && !error.cause);
});

test('worker accepts a full bounded claim with valid nested legacy object keys', async () => {
  const paths = Array.from({ length: 100 }, (_, i) => photo('one', 'legacy/' + i + '.jpg'));
  const jobs = [{ ...validJob(), paths }];
  const removed = [];
  const finishes = [];
  const result = await processPhotoCleanup({
    async rpc(name, args) {
      if (name === 'banana_claim_photo_cleanup') return { data: jobs };
      assert.equal(name, 'banana_finish_photo_cleanup');
      finishes.push(args);
      return {};
    },
    storage: { from(bucket) {
      assert.equal(bucket, 'photos');
      return { async remove(keys) { removed.push(...keys); return {}; } };
    } },
  });
  assert.deepEqual(removed, paths);
  assert.deepEqual(finishes, [{ p_listing_id: ids.one, p_attempt: 1, p_retry: false }]);
  assert.deepEqual(result, { claimed: 1, retrying: 0 });
});
