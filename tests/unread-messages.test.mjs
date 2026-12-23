import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnreadChannelTopic, emptyUnread, validateUnread, unreadBadge, unreadLabel, markLoadedRead, fetchUnread } from '../mobile/src/unreadMessages.js';

const user = '11111111-1111-1111-1111-111111111111';
const peer = '22222222-2222-2222-2222-222222222222';
const id = '33333333-3333-3333-3333-333333333333';
const other = '44444444-4444-4444-4444-444444444444';
const row = (id, sender_id) => ({ id, sender_id, body: 'test', created_at: '2026-01-01T00:00:00Z' });

test('valid exact totals and singular/plural labels', () => {
  assert.deepEqual(validateUnread({ total: 3, byChat: { [id]: 1, [other]: 2 } }), { total: 3, byChat: { [id]: 1, [other]: 2 } });
  assert.deepEqual(validateUnread(emptyUnread()), emptyUnread());
  assert.equal(unreadBadge(1), '1');
  assert.equal(unreadBadge(2), '2');
  assert.equal(unreadBadge(100), '99+');
  assert.equal(unreadLabel(1), '1 unread message');
  assert.equal(unreadLabel(2), '2 unread messages');
});
test('rejects malformed, inconsistent, and negative counts', () => {
  for (const value of [null, {}, { total: 1, byChat: {} }, { total: -1, byChat: {} }, { total: 1, byChat: { bad: 1 } }, { total: 0, byChat: { [id]: 0 } }]) {
    assert.throws(() => validateUnread(value));
  }
});
test('read request only includes loaded incoming IDs, deduplicated and account bound', async () => {
  const calls = [];
  await markLoadedRead({ rpc: async (...args) => { calls.push(args); return {}; } }, user, [row(id, peer), row(id, peer), row(other, user)], () => true);
  assert.deepEqual(calls, [['banana_mark_messages_read', { p_user_id: user, p_message_ids: [id] }]]);
});
test('hidden account cannot start a read request', async () => {
  await markLoadedRead({ rpc: async () => assert.fail('unexpected request') }, user, [row(id, peer)], () => false);
});
test('count calls pin account and propagate backend errors instead of fabricating totals', async () => {
  const client = { rpc: async (op, args) => { assert.equal(op, 'banana_unread_counts'); assert.deepEqual(args, { p_user_id: user }); return { data: { total: 2, byChat: { [id]: 2 } } }; } };
  assert.equal((await fetchUnread(client, user)).total, 2);
  await assert.rejects(() => fetchUnread({ rpc: async () => ({ error: new Error('unavailable') }) }, user));
});
test('batched reads stop on a hidden view or changed account', async () => {
  const rows = Array.from({ length: 101 }, (_, index) => row('33333333-3333-3333-3333-' + String(index).padStart(12, '0'), peer));
  let active = true, calls = 0;
  await markLoadedRead({ rpc: async (_op, args) => { calls++; assert.equal(args.p_message_ids.length, 100); active = false; return {}; } }, user, rows, () => active);
  assert.equal(calls, 1);
});

test('each focused subscription gets a fresh account-scoped topic', () => {
  const first = createUnreadChannelTopic('browse', user, 0);
  const refocused = createUnreadChannelTopic('browse', user, 0);
  const resumed = createUnreadChannelTopic('browse', user, 1);
  const otherAccount = createUnreadChannelTopic('browse', peer, 0);
  assert.equal(new Set([first, refocused, resumed, otherAccount]).size, 4);
  assert.ok(first.startsWith('native-unread:browse:' + user + ':0:'));
  assert.ok(otherAccount.startsWith('native-unread:browse:' + peer + ':0:'));
});
