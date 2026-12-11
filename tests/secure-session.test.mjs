import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = (await readFile(new URL('../mobile/src/sessionStorage.js', import.meta.url), 'utf8'))
  .replace(/^import .*\n/gm, '').replace('export const sessionStorage', 'const sessionStorage');

function fixture() {
  const entries = new Map();
  let nextId = 0;
  let failOnKey = '';
  const store = {
    getItemAsync: async key => entries.get(key) ?? null,
    setItemAsync: async (key, value) => {
      assert.ok(Buffer.byteLength(value) <= 1500);
      if (key === failOnKey) throw new Error('Secure storage unavailable');
      entries.set(key, value);
    },
    deleteItemAsync: async key => { entries.delete(key); },
  };
  const adapter = new Function('SecureStore', 'randomUUID', source + '\nreturn sessionStorage;')(
    store, () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`,
  );
  return { adapter, entries, failWhenWriting(key) { failOnKey = key; } };
}

test('large sessions round trip and superseded tokens are removed', async () => {
  const { adapter, entries } = fixture();
  const large = 'local session 🍌'.repeat(400);
  assert.equal(await adapter.getItem('session'), null);
  await adapter.setItem('session', large);
  assert.equal(await adapter.getItem('session'), large);
  await adapter.setItem('session', 'updated');
  assert.deepEqual([...entries.keys()].sort(), ['session', 'session.00000000-0000-4000-8000-000000000002.0']);
  assert.equal(await adapter.getItem('session'), 'updated');
  await adapter.removeItem('session');
  assert.deepEqual([...entries], []);
});

test('interrupted replacement leaves the previous session readable', async () => {
  const { adapter, entries, failWhenWriting } = fixture();
  await adapter.setItem('session', 'previous');
  failWhenWriting('session');
  await assert.rejects(adapter.setItem('session', 'next'.repeat(900)), /unavailable/);
  assert.equal(await adapter.getItem('session'), 'previous');
  assert.deepEqual([...entries.keys()].sort(), ['session', 'session.00000000-0000-4000-8000-000000000001.0']);
});

test('corrupted encoded session returns null instead of crashing', async () => {
  const { adapter, entries } = fixture();
  await adapter.setItem('session', 'valid');
  const manifest = JSON.parse(entries.get('session'));
  entries.set('session.' + manifest.id + '.0', '%invalid');
  assert.equal(await adapter.getItem('session'), null);
});

test('oversized sessions are rejected without overwriting the existing session', async () => {
  const { adapter, entries } = fixture();
  await adapter.setItem('session', 'previous');
  const before = [...entries];
  await assert.rejects(adapter.setItem('session', 'x'.repeat(1500 * 257)), /secure storage limit/);
  assert.deepEqual([...entries], before);
  assert.equal(await adapter.getItem('session'), 'previous');
});
