import assert from 'node:assert/strict';
import test from 'node:test';
import { sendChatMessage } from '../mobile/src/chatApi.js';

const message = { id: 'id', chat_id: 'chat', sender_id: 'sender', body: 'Hello' };

function clientWithResult(error, existing) {
  const filters = {};
  const calls = [];
  const query = {
    insert(values) { calls.push(values); return { error }; },
    select() { return this; },
    eq(key, value) { filters[key] = value; return this; },
    maybeSingle() { return { data: existing, error: null }; },
  };
  return { filters, calls, from() { return query; } };
}

test('successful sends do not need a follow-up lookup', async () => {
  const client = clientWithResult(null, null);
  await sendChatMessage(client, message);
  assert.deepEqual(client.calls, [message]);
  assert.deepEqual(client.filters, {});
});

test('a retried send is confirmed only when the stored message matches', async () => {
  const duplicate = { code: '23505' };
  const client = clientWithResult(duplicate, { id: message.id });
  await sendChatMessage(client, message);
  assert.deepEqual(client.filters, message);

  const missing = clientWithResult(duplicate, null);
  await assert.rejects(sendChatMessage(missing, message), error => error === duplicate);
});
