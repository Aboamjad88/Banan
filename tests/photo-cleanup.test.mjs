import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { processPhotoCleanup } from '../supabase/functions/photo-cleanup/worker.mjs';

const root = new URL('../', import.meta.url);

test('worker handles success, missing photos, a storage error, and a rejected request', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const finishes = [];
  const removed = [];
  const status = await processPhotoCleanup({
    async rpc(name, args) {
      if (name === 'banana_claim_photo_cleanup') {
        return { data: [
          { listing_id: 'one', attempt: 1, paths: ['one.jpg'] },
          { listing_id: 'empty', attempt: 2, paths: [] },
          { listing_id: 'error', attempt: 2, paths: ['error.jpg'] },
          { listing_id: 'offline', attempt: 3, paths: ['offline.jpg'] },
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
        if (path === 'offline.jpg') throw new Error('offline');
        return { error: path === 'error.jpg' ? new Error('unavailable') : null };
      } };
    } },
  });

  assert.deepEqual(removed, ['one.jpg', 'error.jpg', 'offline.jpg']);
  assert.deepEqual(status, { claimed: 4, retrying: 2 });
  assert.deepEqual(Object.fromEntries(finishes.map((job) => [
    job.p_listing_id, [job.p_attempt, job.p_retry],
  ])), { one: [1, false], empty: [2, false], error: [2, true], offline: [3, true] });
  assert.equal(logged.mock.callCount(), 2);
});

test('worker surfaces a failed claim or finish so the lease can expire', async () => {
  await assert.rejects(processPhotoCleanup({
    async rpc() { return { error: new Error('claim unavailable') }; },
  }), /claim unavailable/);
  await assert.rejects(processPhotoCleanup({
    async rpc(name) {
      return name === 'banana_claim_photo_cleanup'
        ? { data: [{ listing_id: 'one', attempt: 1, paths: [] }] }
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
