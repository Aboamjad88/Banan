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
  return { filters, calls, auth: { getUser: async () => ({ data: { user: { id: message.sender_id } }, error: null }) }, from() { return query; } };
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

test('invalid or privileged message fields never reach the database', async () => {
  const invalid = [
    null, [], {}, { ...message, sender_id: '' },
    { ...message, chat_id: null }, { ...message, body: '   ' },\n    { ...message, body: '\u200B\u200D\uFEFF' },\n    { ...message, body: 'Hello\u0000world' },
    { ...message, body: 'x'.repeat(1001) },
    { ...message, is_moderator: true },
    { ...message, created_at: '2099-01-01' },
    { ...message, body: 12 },
  ];
  for (const value of invalid) {
    const client = clientWithResult(null, null);
    await assert.rejects(sendChatMessage(client, value), /Invalid chat message fields/);
    assert.deepEqual(client.calls, []);
  }
});

test('messages at the 1000-character limit are accepted', async () => {
  const client = clientWithResult(null, null);
  const longMessage = { ...message, body: 'x'.repeat(1000) };
  await sendChatMessage(client, longMessage);
  assert.deepEqual(client.calls, [longMessage]);
});


test('spoofed sender and unauthenticated sessions never insert a message', async () => {
  const spoofed = clientWithResult(null, null);
  await assert.rejects(sendChatMessage(spoofed, { ...message, sender_id: 'other-user' }), /Chat sender does not match authenticated user/);
  assert.deepEqual(spoofed.calls, []);

  const signedOut = clientWithResult(null, null);
  signedOut.auth.getUser = async () => ({ data: { user: null }, error: null });
  await assert.rejects(sendChatMessage(signedOut, message), /Chat sender does not match authenticated user/);
  assert.deepEqual(signedOut.calls, []);

  const failedAuth = clientWithResult(null, null);
  const authError = new Error('Auth unavailable');
  failedAuth.auth.getUser = async () => ({ data: { user: null }, error: authError });
  await assert.rejects(sendChatMessage(failedAuth, message), error => error === authError);
  assert.deepEqual(failedAuth.calls, []);
});

test('visible Unicode messages and ordinary line breaks remain valid', async () => {
  const client = clientWithResult(null, null);
  const valid = { ...message, body: 'Salaam 👋\nHow are you?' };
  await sendChatMessage(client, valid);
  assert.deepEqual(client.calls, [valid]);
});
