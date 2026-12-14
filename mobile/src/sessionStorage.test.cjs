'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const UUID = '123e4567-e89b-42d3-a456-426614174000';
function harness(manifest, chunks = {}) {
  const reads = [];
  const secureStore = {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
    async getItemAsync(key) {
      reads.push(key);
      return key === 'session' ? manifest : (Object.hasOwn(chunks, key) ? chunks[key] : null);
    },
    async setItemAsync() {},
    async deleteItemAsync() {},
  };
  const source = fs.readFileSync(require.resolve('./sessionStorage.js'), 'utf8')
    .replace(/^import .*;\r?\n/gm, '')
    .replace('export const sessionStorage =', 'const sessionStorage =')
    + '\nthis.sessionStorage = sessionStorage;';
  const context = { SecureStore: secureStore, randomUUID: () => UUID, decodeURIComponent, encodeURIComponent, JSON, Number, Object, Array, Error };
  vm.runInNewContext(source, context);
  return { storage: context.sessionStorage, reads };
}

test('missing manifest returns null without fetching parts', async () => {
  const { storage, reads } = harness(null);
  assert.equal(await storage.getItem('session'), null);
  assert.deepEqual(reads, ['session']);
});

for (const manifest of [
  'not-json', 'null', '[]', '{}',
  JSON.stringify({ id: '../other', parts: 2 }),
  JSON.stringify({ id: UUID, parts: -1 }),
  JSON.stringify({ id: UUID, parts: 0 }),
  JSON.stringify({ id: UUID, parts: 257 }),
  JSON.stringify({ id: UUID, parts: 1.5 }),
  JSON.stringify({ id: UUID, parts: '2' }),
]) {
  test('invalid session manifest fails closed: ' + manifest, async () => {
    const { storage, reads } = harness(manifest);
    assert.equal(await storage.getItem('session'), null);
    assert.deepEqual(reads, ['session'], 'must not access derived SecureStore keys');
  });
}

test('valid manifest reads only the expected part keys', async () => {
  const { storage, reads } = harness(JSON.stringify({ id: UUID, parts: 2 }));
  assert.equal(await storage.getItem('session'), null);
  assert.deepEqual(reads, ['session', 'session.' + UUID + '.0']);
});


test('missing later session chunk returns null without reading unrelated keys', async () => {
  const { storage, reads } = harness(JSON.stringify({ id: UUID, parts: 2 }), {
    ['session.' + UUID + '.0']: 'valid',
  });
  assert.equal(await storage.getItem('session'), null);
  assert.deepEqual(reads, ['session', 'session.' + UUID + '.0', 'session.' + UUID + '.1']);
});

test('corrupt percent encoding in stored session fails closed', async () => {
  const { storage, reads } = harness(JSON.stringify({ id: UUID, parts: 1 }), {
    ['session.' + UUID + '.0']: '%E0%A4%A',
  });
  assert.equal(await storage.getItem('session'), null);
  assert.deepEqual(reads, ['session', 'session.' + UUID + '.0']);
});
