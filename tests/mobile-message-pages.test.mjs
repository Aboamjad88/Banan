import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchMessagePage, refreshMessageHistory, messagePageSize } from '../mobile/src/messagePages.js';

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

function pagedMock(rows) {
  const cursors = [];
  return {
    cursors,
    from() {
      let filter = '';
      const query = {
        select() { return this; }, eq() { return this; }, order() { return this; },
        limit() { return this; },
        or(value) { filter = value; return this; },
        then(resolve, reject) {
          cursors.push(filter);
          const match = filter.match(/id\.lt\.([0-9a-f-]+)\)/i);
          const available = match ? rows.filter(row => row.id < match[1]) : rows;
          return Promise.resolve({ data: available.slice(0, 101), error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

test('refresh preserves loaded depth when a new message arrives and rereads all rows', async () => {
  const rows = Array.from({ length: 205 }, (_, i) => row(205 - i));
  const client = pagedMock(rows);
  const result = await refreshMessageHistory(client, chat, 2, () => true);
  assert.equal(result.depth, 2);
  assert.equal(result.items.length, 100);
  assert.equal(result.older.length, 100);
  assert.equal(result.older[0].id, id(6));
  assert.equal(result.items.at(-1).id, id(205));
  assert.deepEqual(result.next, { at, id: id(6) });
  assert.equal(client.cursors.length, 2);
});

test('refresh drops deleted rows and stops at the actual end of history', async () => {
  const client = pagedMock([row(3), row(1)]);
  const result = await refreshMessageHistory(client, chat, 3, () => true);
  assert.deepEqual(result.items.map(row => row.id), [id(1), id(3)]);
  assert.deepEqual(result.older, []);
  assert.equal(result.depth, 1);
  assert.equal(result.next, null);
});

test('refresh discards results if the private session changes between pages', async () => {
  const client = pagedMock(Array.from({ length: 150 }, (_, i) => row(150 - i)));
  const result = await refreshMessageHistory(client, chat, 2, () => client.cursors.length === 0);
  assert.equal(result, null);
  assert.equal(client.cursors.length, 1);
});

test('refresh fails closed on a denied page or invalid depth', async () => {
  const denied = { code: '42501' };
  await assert.rejects(refreshMessageHistory(mock(null, denied), chat, 1, () => true), e => e === denied);
  await assert.rejects(refreshMessageHistory(mock([]), chat, 0, () => true), /Invalid history depth/);
});

test('malformed message content and sender identity fail before rendering', async () => {
  for (const invalid of [
    { body: null }, { body: { text: 'unexpected object' } }, { body: 42 },
    { sender_id: undefined }, { sender_id: 'not-an-account-id' },
  ]) {
    await assert.rejects(fetchMessagePage(mock([{ ...row(1), ...invalid }]), chat), /Invalid message page/);
  }
  const valid = { ...row(1), sender_id: id(50) };
  assert.deepEqual((await fetchMessagePage(mock([valid, row(2)]), chat)).items, [row(2), valid]);
});

test('a repeated page cannot return duplicated private conversation history', async () => {
  const rows = Array.from({ length: 101 }, (_, i) => row(101 - i));
  await assert.rejects(refreshMessageHistory(mock(rows), chat, 2, () => true), /Invalid message history/);
});
