import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchMessagePage, messagePageSize } from '../mobile/src/messagePages.js';

const chat = '00000000-0000-0000-0000-000000000001';
const at = '2026-12-15T10:20:30.123456+00:00';
const id = n => '00000000-0000-0000-0000-' + String(n).padStart(12, '0');
const row = n => ({ id: id(n), sender_id: null, body: 'Test', created_at: at });

function mock(data, error = null) {
  const calls = [];
  const query = {
    select(value) { calls.push(['select', value]); return this; },
    eq(...args) { calls.push(['eq', ...args]); return this; },
    order(...args) { calls.push(['order', ...args]); return this; },
    limit(value) { calls.push(['limit', value]); return this; },
    or(value) { calls.push(['or', value]); return this; },
    then(resolve, reject) { return Promise.resolve({ data, error }).then(resolve, reject); },
  };
  return { calls, from(table) { calls.push(['from', table]); return query; } };
}

test('first page is chronological and retains a precise cursor for more results', async () => {
  const rows = Array.from({ length: messagePageSize + 1 }, (_, i) => row(101 - i));
  const client = mock(rows);
  const page = await fetchMessagePage(client, chat);
  assert.equal(page.items.length, 100);
  assert.equal(page.items[0].id, id(2));
  assert.equal(page.items.at(-1).id, id(101));
  assert.deepEqual(page.next, { at, id: id(2) });
  assert.deepEqual(client.calls.slice(0, 6), [
    ['from', 'messages'], ['select', 'id,sender_id,body,created_at'], ['eq', 'chat_id', chat],
    ['order', 'created_at', { ascending: false }], ['order', 'id', { ascending: false }], ['limit', 101],
  ]);
});

test('older page uses timestamp and UUID tie-breaker without losing microseconds', async () => {
  const client = mock([row(1)]);
  const page = await fetchMessagePage(client, chat, { at, id: id(2) });
  assert.deepEqual(client.calls.at(-1), ['or', 'created_at.lt."' + at + '",and(created_at.eq."' + at + '",id.lt.' + id(2) + ')']);
  assert.deepEqual(page, { items: [row(1)], next: null });
});

test('invalid identifiers and filter injection are rejected before database access', async () => {
  const client = mock([]);
  await assert.rejects(fetchMessagePage(client, 'bad'), /Invalid message cursor/);
  for (const cursor of [{ at: at + ',id.gt.0', id: id(1) }, { at, id: 'bad' }, { at: '', id: id(1) }]) {
    await assert.rejects(fetchMessagePage(client, chat, cursor), /Invalid message cursor/);
  }
  assert.deepEqual(client.calls, []);
});

test('errors and malformed pages never become a successful empty page', async () => {
  const denied = { code: '42501' };
  await assert.rejects(fetchMessagePage(mock(null, denied), chat), e => e === denied);
  for (const data of [null, [row(1), row(1)], [{ ...row(1), created_at: 'bad' }]]) {
    await assert.rejects(fetchMessagePage(mock(data), chat), /Invalid message page/);
  }
  assert.deepEqual(await fetchMessagePage(mock([]), chat), { items: [], next: null });
});
