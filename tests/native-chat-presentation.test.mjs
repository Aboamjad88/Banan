import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { messageTime, newestFirst } from '../mobile/src/chatPresentation.js';

test('newest-first display retains all messages and does not mutate chronological history', () => {
  const older = Object.freeze(['a', 'b']);
  const recent = Object.freeze(['c', 'd']);
  assert.deepEqual(newestFirst(older, recent), ['d', 'c', 'b', 'a']);
  assert.deepEqual(newestFirst([], []), []);
  assert.deepEqual(older, ['a', 'b']);
  assert.deepEqual(recent, ['c', 'd']);
});
test('timestamps use device locale and omit missing or invalid timestamps', () => {
  const now = new Date(2026, 11, 19, 15, 30);
  assert.equal(messageTime(now.toISOString(), now), now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}));
  const past = new Date(2025, 11, 19, 15, 30);
  assert.equal(messageTime(past.toISOString(), now), past.toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'}) + ' · ' + past.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}));
  for (const date of [null, '', 'invalid', undefined]) assert.equal(messageTime(date, now), '');
});
test('chat presentation preserves read history, reporting, blocking, and explicit send rules', () => {
  const source = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /inverted data=\{newestFirst\(older, items\)\}/);
  assert.match(source, /ListFooterComponent=\{cursor \?/);
  assert.match(source, /onPress=\{\(\) => report\(item.id\)\}/);
  assert.match(source, /onPress=\{block\}/);
  assert.match(source, /banana_marketplace_rules_accepted/);
  assert.match(source, /if \(!backend \|\| pending.current \|\| !peer \|\| archived \|\| !text.trim\(\)\) return/);
});
test('inbox renders only the server-authorized sender and timestamp, clears rows on hide', () => {
  const source = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.match(source, /client.rpc\('banana_inbox', \{ p_limit: 100 \}\)/);
  assert.match(source, /item.last_sender === userId/);
  assert.match(source, /messageTime\(item.last_at\)/);
  assert.match(source, /const hide = useCallback\(\(\) => \{\s+setItems\(\[\]\)/);
  assert.match(source, /current && started === version && isPrivateViewCurrent\(gate.current, epoch\)/);
});
