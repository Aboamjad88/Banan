import assert from 'node:assert/strict';
import test from 'node:test';
import { sendChatMessage, isValidMessageBody, MAX_MESSAGE_LENGTH } from '../mobile/src/chatApi.js';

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
    { ...message, chat_id: null }, { ...message, body: '   ' },
    { ...message, body: '\u200B\u200D\uFEFF' },
    { ...message, body: 'Hello\u0000world' },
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

test('duplicate lookup errors are propagated instead of reporting delivery', async () => {
  const duplicate = { code: '23505' };
  const lookupError = new Error('Message lookup denied');
  const client = clientWithResult(duplicate, { id: message.id });
  client.from = () => ({
    insert: () => ({ error: duplicate }),
    select: () => ({
      eq() { return this; },
      maybeSingle: () => ({ data: { id: message.id }, error: lookupError }),
    }),
  });
  await assert.rejects(sendChatMessage(client, message), error => error === lookupError);
});

test('duplicate IDs with mismatched stored message fields are not acknowledged', async () => {
  const duplicate = { code: '23505' };
  const client = clientWithResult(duplicate, { id: 'different-message-id' });
  await assert.rejects(sendChatMessage(client, message), error => error === duplicate);
  assert.deepEqual(client.filters, message);
});

test('non-duplicate insertion errors never attempt a delivery lookup', async () => {
  const denied = { code: '42501', message: 'Permission denied' };
  const client = clientWithResult(denied, { id: message.id });
  await assert.rejects(sendChatMessage(client, message), error => error === denied);
  assert.deepEqual(client.filters, {});
});

test('noncanonical message, chat, and sender IDs are rejected before authentication or database access', async () => {
  const invalidIds = ['', ' ', '../other', 'other/chat', 'other\\\\chat', '%2e%2e', 'a?b', 'a#b', 'a.b', 'a'.repeat(129), '\\u0000id'];
  for (const field of ['id', 'chat_id', 'sender_id']) {
    for (const value of invalidIds) {
      const client = clientWithResult(null, null);
      client.auth.getUser = async () => { throw new Error('Authentication must not be reached'); };
      await assert.rejects(sendChatMessage(client, { ...message, [field]: value }), /Invalid chat message fields/, field + ': ' + value);
      assert.deepEqual(client.calls, []);
    }
  }
});

test('canonical UUID-like IDs remain valid', async () => {
  const client = clientWithResult(null, null);
  const valid = { ...message, id: 'e6b1a09a-342e-4d2a-a1bb-43ce947c5d20', chat_id: 'chat_42', sender_id: 'sender-42' };
  client.auth.getUser = async () => ({ data: { user: { id: valid.sender_id } }, error: null });
  await sendChatMessage(client, valid);
  assert.deepEqual(client.calls, [valid]);
});

test('composer validation rejects invisible-only and malformed messages without stripping visible Unicode', () => {
  for (const body of ['', '  ', '\u200B\u200D\u2060\uFEFF', 'Hello\u0000world', 'a'.repeat(MAX_MESSAGE_LENGTH + 1), null]) {
    assert.equal(isValidMessageBody(body), false);
  }
  for (const body of ['Salaam', '👩‍💻', 'مرحبا', 'Line one\nLine two', 'a'.repeat(MAX_MESSAGE_LENGTH)]) {
    assert.equal(isValidMessageBody(body), true);
  }
});
