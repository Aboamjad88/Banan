import test from 'node:test';
import assert from 'node:assert/strict';
import { blockedNames, listBlockedIds, unblockOwnedAccount } from '../mobile/src/blockedApi.js';

test('blocked IDs are independently paginated and scoped to the blocker', async () => {
  const ranges = [];
  const client = { from(table) {
    assert.equal(table, 'banana_user_blocks');
    return { select() { return this; }, eq(field, id) {
      assert.deepEqual([field, id], ['blocker_id', 'me']); return this;
    }, order(field) { assert.equal(field, 'blocked_id'); return this; }, range(start, end) {
      ranges.push([start, end]);
      return { data: Array.from({ length: start === 0 ? 100 : 1 }, (_, i) => ({ blocked_id: String(start + i) })), error: null };
    } };
  } };
  assert.equal((await listBlockedIds(client, 'me', () => true)).length, 101);
  assert.deepEqual(ranges, [[0, 99], [100, 199]]);
});

test('a hidden private view discards an outstanding block-list response', async () => {
  let active = true;
  const client = { from() { return { select() { return this; }, eq() { return this; }, order() { return this; },
    async range() { active = false; return { data: [{ blocked_id: 'other' }] }; } }; } };
  assert.deepEqual(await listBlockedIds(client, 'me', () => active), []);
});

test('profile lookup failures leave block IDs manageable and reject unrelated names', async () => {
  const client = { from() { return { select() { return this; }, async in() {
    return { data: [{ id: 'other', name: 'Seller' }, { id: 'outside', name: 'Private' }] };
  } }; } };
  assert.deepEqual([...await blockedNames(client, ['other'], () => true)], [['other', 'Seller']]);
  client.from = () => { throw new Error('profile unavailable'); };
  assert.equal((await blockedNames(client, ['other'], () => true)).size, 0);
});

test('unblock verifies account and requires a confirmed owner-scoped deletion', async () => {
  let result = { data: null, error: null };
  const filters = [];
  const client = { auth: { getUser: async () => ({ data: { user: { id: 'me' } } }) }, from(table) {
    assert.equal(table, 'banana_user_blocks');
    return { delete() { return this; }, eq(field, id) { filters.push([field, id]); return this; },
      select() { return this; }, maybeSingle() { return result; } };
  } };
  await assert.rejects(unblockOwnedAccount(client, 'wrong', 'other'), /verified/);
  assert.equal(filters.length, 0);
  await assert.rejects(unblockOwnedAccount(client, 'me', 'other'), /not confirmed/);
  result = { data: { blocked_id: 'other' }, error: null };
  await unblockOwnedAccount(client, 'me', 'other');
  assert.deepEqual(filters, [['blocker_id', 'me'], ['blocked_id', 'other'], ['blocker_id', 'me'], ['blocked_id', 'other']]);
});
