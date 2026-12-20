import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = path => readFileSync(new URL('../mobile/src/' + path, import.meta.url), 'utf8');

test('meet-up advice is accessible and contains practical safety precautions', () => {
  const card = source('MeetupSafety.jsx');
  assert.match(card, /accessibilityState=\{\{ expanded \}\}/);
  assert.match(card, /minHeight: 44/);
  for (const phrase of ['well-lit public place', 'Bring someone you trust', 'before paying', 'leave or cancel the deal']) {
    assert.ok(card.includes(phrase), phrase);
  }
});
test('active public listings and marketplace rules show safety guidance', () => {
  assert.match(source('app/listings/[id].jsx'), /!owner && !listing\.sold && listing\.banana_review_state === 'approved' && <MeetupSafety initiallyExpanded/);
  assert.match(source('app/rules.jsx'), /<MeetupSafety initiallyExpanded/);
});
test('chat guidance does not crowd the keyboard or appear in archived threads', () => {
  const chat = source('app/chat/[id].jsx');
  assert.match(chat, /peer && !archived && !keyboardVisible \? <MeetupSafety/);
  assert.equal(chat.match(/ListFooterComponent=/g)?.length, 1);
  assert.match(chat, /Load older messages/);
});
