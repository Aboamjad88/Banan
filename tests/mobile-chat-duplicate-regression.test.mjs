import assert from 'node:assert/strict';
import test from 'node:test';
import { sendChatMessage } from '../mobile/src/chatApi.js';

const message = { id: 'msg-1', chat_id: 'chat-1', sender_id: 'seller-1', body: 'Hello' };

function mockClient(insertError, lookupResult = { data: null, error: null }) {
  const calls = { lookups: 0, filters: [], inserts: [] };
  const query = {
    insert(value) { calls.inserts.push(value); return { error: insertError }; },
    select(column) { calls.lookups++; assert.equal(column, 'id'); return this; },
    eq(column, value) { calls.filters.push([column, value]); return this; },
    maybeSingle() { return lookupResult; },
  };
  return {
    calls,
    auth: { getUser: async () => ({ data: { user: { id: message.sender_id } }, error: null }) },
    from(table) { assert.equal(table, 'messages'); return query; },
  };
}

test('duplicate IDs only count as successful retries for the exact stored message', async () => {
  const duplicate = { code: '23505' };
  const client = mockClient(duplicate, { data: { id: message.id }, error: null });
  await sendChatMessage(client, message);
  assert.deepEqual(client.calls.filters, [
    ['id', message.id], ['chat_id', message.chat_id],
    ['sender_id', message.sender_id], ['body', message.body],
  ]);
});

test('duplicate ID with missing or mismatched record retains original conflict', async () => {
  const duplicate = { code: '23505' };
  for (const data of [null, { id: 'different' }]) {
    const client = mockClient(duplicate, { data, error: null });
    await assert.rejects(sendChatMessage(client, message), error => error === duplicate);
    assert.equal(client.calls.lookups, 1);
  }
});

test('duplicate lookup errors propagate instead of falsely confirming delivery', async () => {
  const duplicate = { code: '23505' };
  const lookupError = new Error('Read denied');
  const client = mockClient(duplicate, { data: null, error: lookupError });
  await assert.rejects(sendChatMessage(client, message), error => error === lookupError);
});

test('non-duplicate insert failures never trigger a retry lookup', async () => {
  const denied = { code: '42501' };
  const client = mockClient(denied);
  await assert.rejects(sendChatMessage(client, message), error => error === denied);
  assert.equal(client.calls.lookups, 0);
});
