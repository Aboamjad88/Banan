import assert from 'node:assert/strict';
import test from 'node:test';
import { processPhotoCleanup } from '../supabase/functions/photo-cleanup/worker.mjs';

test('photo cleanup handles an empty or null claim queue without touching storage', async () => {
  for (const data of [[], null]) {
    let calls = 0;
    const client = {
      async rpc(name) {
        calls++;
        assert.equal(name, 'banana_claim_photo_cleanup');
        return { data, error: null };
      },
      storage: {
        from() { throw new Error('Storage must not be accessed for an empty queue'); },
      },
    };
    assert.deepEqual(await processPhotoCleanup(client), { claimed: 0, retrying: 0 });
    assert.equal(calls, 1);
  }
});

test('photo cleanup rejects malformed claim responses without touching storage', async () => {
  for (const data of [{ listing_id: 'bad' }, 'unexpected', 7]) {
    const client = {
      async rpc(name) {
        assert.equal(name, 'banana_claim_photo_cleanup');
        return { data, error: null };
      },
      storage: {
        from() { throw new Error('Storage must not be accessed for malformed claims'); },
      },
    };
    await assert.rejects(processPhotoCleanup(client), {
      name: 'TypeError',
      message: 'Photo cleanup claim must return an array',
    });
  }
});

test('malformed cleanup paths are retried without deleting storage objects', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const finishes = [];
  let storageCalls = 0;
  const data = [
    { listing_id: 'string', attempt: 1, paths: 'unexpected.jpg' },
    { listing_id: 'null', attempt: 1, paths: null },
    { listing_id: 'mixed', attempt: 1, paths: ['valid.jpg', null] },
  ];
  const result = await processPhotoCleanup({
    async rpc(name, args) {
      if (name === 'banana_claim_photo_cleanup') return { data };
      assert.equal(name, 'banana_finish_photo_cleanup');
      finishes.push(args);
      return { error: null };
    },
    storage: {
      from() {
        storageCalls++;
        throw new Error('Malformed paths must not reach storage');
      },
    },
  });
  assert.deepEqual(result, { claimed: 3, retrying: 3 });
  assert.equal(storageCalls, 0);
  assert.equal(logged.mock.callCount(), 3);
  assert.deepEqual(finishes.map(({ p_retry }) => p_retry), [true, true, true]);
});

test('unsafe cleanup object keys are retried without deleting storage', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const unsafe = ['/absolute.jpg', 'folder/zero\0byte.jpg', 'folder/newline\nphoto.jpg', 'folder/tab\tphoto.jpg', 'folder/delete\x7f.jpg', '../outside.jpg', 'folder/../outside.jpg', 'folder/./photo.jpg', 'folder//photo.jpg', 'folder\\\\photo.jpg', 'https://example.com/photo.jpg'];
  const jobs = unsafe.map((path, index) => ({ listing_id: String(index), attempt: 1, paths: [path] }));
  const finishes = [];
  let storageCalls = 0;
  const result = await processPhotoCleanup({
    async rpc(name, args) {
      if (name === 'banana_claim_photo_cleanup') return { data: jobs, error: null };
      assert.equal(name, 'banana_finish_photo_cleanup');
      finishes.push(args);
      return { error: null };
    },
    storage: { from() { storageCalls++; throw new Error('Unsafe paths must not reach storage'); } },
  });
  assert.deepEqual(result, { claimed: unsafe.length, retrying: unsafe.length });
  assert.equal(storageCalls, 0);
  assert.equal(logged.mock.callCount(), unsafe.length);
  assert.equal(finishes.length, unsafe.length);
  assert.ok(finishes.every(finish => finish.p_retry === true));
});


test('malformed cleanup job metadata never reaches storage and valid jobs still finish', async (t) => {
  t.mock.method(console, 'error', () => {});
  const invalid = [
    { listing_id: '', attempt: 1, paths: ['photo.jpg'] },
    { listing_id: 'listing', attempt: 0, paths: ['photo.jpg'] },
    { listing_id: 'listing', attempt: 1.5, paths: ['photo.jpg'] },
    { listing_id: 'listing', attempt: '1', paths: ['photo.jpg'] },
    { listing_id: null, attempt: 1, paths: ['photo.jpg'] },
  ];
  const finished = [];
  let removals = 0;
  const result = await processPhotoCleanup({
    async rpc(name, args) {
      if (name === 'banana_claim_photo_cleanup') return { data: invalid };
      assert.equal(name, 'banana_finish_photo_cleanup');
      finished.push(args);
      return { error: null };
    },
    storage: { from() { removals++; throw new Error('Invalid metadata must not delete files'); } },
  });
  assert.deepEqual(result, { claimed: invalid.length, retrying: invalid.length });
  assert.equal(removals, 0);
  assert.equal(finished.length, invalid.length);
  assert.ok(finished.every(x => x.p_retry === true));
});
