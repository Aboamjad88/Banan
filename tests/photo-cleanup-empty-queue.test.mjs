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
