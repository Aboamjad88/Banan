import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { conversationPeer, filterInboxThreads, messageTime, newestFirst, peerInitial, publicPeerName, retainAuthorizedPeerNames } from '../mobile/src/chatPresentation.js';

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
  assert.match(source, /if \(!backend \|\| pending.current \|\| !peer \|\| archived \|\| !canSend\) return/);
});
test('inbox renders only the server-authorized sender and timestamp, clears rows on hide', () => {
  const source = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.match(source, /client.rpc\('banana_inbox', \{ p_limit: 100 \}\)/);
  assert.match(source, /item.last_sender === userId/);
  assert.match(source, /messageTime\(item.last_at\)/);
  assert.match(source, /const hide = useCallback\(\(\) => \{\s+setItems\(\[\]\)/);
  assert.match(source, /current && started === version && isPrivateViewCurrent\(gate.current, epoch\)/);
});

test('native chat keeps the composer in the keyboard-adjusted layout below the real navigation header', () => {
  const source = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /import \{ useHeaderHeight \} from 'expo-router\/react-navigation'/);
  assert.match(source, /const headerHeight = useHeaderHeight\(\)/);
  assert.match(source, /<KeyboardAvoidingView style=\{styles.content\} behavior=\{Platform.OS === 'ios' \? 'padding' : undefined\}\s+keyboardVerticalOffset=\{Platform.OS === 'ios' \? headerHeight : 0\}>/);
  assert.match(source, /paddingBottom: keyboardVisible \? 0 : Math.max\(8, insets.bottom\)/);
  assert.match(source, /keyboardWillShow/);
  assert.match(source, /keyboardWillHide/);
  assert.match(source, /show.remove\(\); hide.remove\(\)/);
  assert.match(source, /style=\{styles.messageList\}/);
  assert.match(source, /messageList: \{ flex: 1, minHeight: 0 \}/);
  assert.match(source, /keyboardDismissMode=\{Platform.OS === 'ios' \? 'interactive' : 'on-drag'\}/);
  assert.match(source, /<TextInput accessibilityLabel=\{t\("Message"\)\}[\s\S]*accessibilityLabel=\{t\("Send message"\)\}[\s\S]*<\/KeyboardAvoidingView>/);
});

test('opening a conversation initializes keyboard visibility without losing its method receiver', () => {
  const source = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  const initialization = source.match(/const \[keyboardVisible, setKeyboardVisible\] = (useState\([^\n]+\));/)?.[1];
  assert.ok(initialization, 'Keyboard visibility initializer must be present');
  const Keyboard = {
    visible: false,
    isVisible() {
      assert.equal(this, Keyboard, 'Keyboard.isVisible must retain its instance');
      return this.visible;
    },
  };
  const useState = initialize => [initialize(), () => {}];
  for (const visible of [false, true]) {
    Keyboard.visible = visible;
    assert.equal(runInNewContext(initialization, { Keyboard, useState })[0], visible);
  }
});

test('inbox row owns its pressed styles and directly opens the selected chat', () => {
  const source = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  const row = source.slice(source.indexOf('renderItem='));
  assert.match(row, /<Pressable accessibilityRole="link" onPress=\{\(\) => \{ Keyboard.dismiss\(\); router.push\(\{ pathname: '\/chat\/\[id\]', params: \{ id: item.id \} \}\); \}\}/);
  assert.match(row, /style=\{\(\{ pressed \}\) => \[styles.card, styles.thread, unread.byChat\[item.id\] > 0 && styles.unreadCard, pressed && styles.pressed\]\}/);
  assert.doesNotMatch(row, /<Link/);
  assert.match(row, /thread: \{ flexDirection: 'row'/);
  assert.match(source, /if \(!valid\(\)\) return;\s+const covers/);
});

test('conversation metadata is optional, gate-checked, and cleared on access loss', () => {
  const source = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /setPeer\(''\);\s+setContext\(\{\}\)/);
  assert.match(source, /if \(isCurrent\(\)\) setContext\(previous => \(\{ \.\.\.previous, thumbnail:/);
  assert.match(source, /profilePictures\(client,\[peerId\]\)\.then\(pictures=>\{ if\(isCurrent\(\)\)setContext\(previous=>\(\{\.\.\.previous,profilePhoto:/);
  assert.match(source, /client.from\('profiles'\).select\('name'\).eq\('id', peerId\)/);
  assert.match(source, /if \(!isCurrent\(\) \|\| photos.error\) return;/);
});

test('inbox search matches seller, listing, and preview without mutating server order', () => {
  const rows = Object.freeze([
    Object.freeze({title: 'Phone', peerName: 'Deeqo', last_text: 'Hello'}),
    Object.freeze({title: 'Sofa', last_text: null}),
  ]);
  assert.equal(filterInboxThreads(rows, ' '), rows);
  for (const term of [' PHONE ', 'deeqo', 'hello']) assert.deepEqual(filterInboxThreads(rows, term), [rows[0]]);
  assert.deepEqual(filterInboxThreads(rows, 'missing'), []);
  assert.deepEqual(filterInboxThreads(rows, 'sofa'), [rows[1]]);
  assert.equal(peerInitial('  Deeqo'), 'D');
  assert.equal(peerInitial(''), '?');
});
test('redesigned inbox keeps search private and navigation available', () => {
  const source = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.match(source, /setItems\(\[\]\);\s+setQuery\(''\)/);
  assert.match(source, /filterInboxThreads\(items, query\)/);
  assert.match(source, /client.from\('profiles'\).select\('id,name'\).in\('id', peerIds\)/);
  assert.match(source, /router.dismissTo\('\/'\)/);
  assert.match(source, /<InboxNav \/>/);
});

test('inbox refreshes on new messages using the authorized RPC, never the event payload', () => {
  const source = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.match(source, /\.on\('postgres_changes', \{ event: 'INSERT', schema: 'public', table: 'messages' \}, \(\) => \{ void load\(\); \}\)/);
  assert.match(source, /client.rpc\('banana_inbox', \{ p_limit: 100 \}\)/);
});

test('inbox publishes authorized rows before optional lookup and guards subsequent updates', () => {
  const source = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.ok(source.indexOf('setItems(previous => retainAuthorizedPeerNames(previous, threads))') < source.indexOf("client.from('listings')"));
  assert.match(source, /try \{\s+const listings = [\s\S]*?if \(!valid\(\)\) return;[\s\S]*?\} catch \{ \/\* Listing lookup failure must not hide authorized conversations/);
});

test('composer and outbound API share message validation and length limit', () => {
  const source = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /const canSend = isValidMessageBody\(text.trim\(\)\)/);
  assert.match(source, /disabled=\{busy \|\| !canSend\}/);
  assert.match(source, /maxLength=\{MAX_MESSAGE_LENGTH\}/);
  assert.match(source, /Tap Send again to retry/);
});

test('unread highlighting preserves selected thread and shows exact counted badge', () => {
  const inbox = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.match(inbox, /<UnreadBadge count=\{unread\.byChat\[item\.id\]\} \/>/);
  assert.match(inbox, /<InboxNav count=\{unread\.total\} \/>/);
  const chat = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  assert.match(chat, /own: \{ backgroundColor: '#184b35'/);
  assert.match(chat, /ownBody: \{ color: '#ffffff' \}/);
  assert.match(chat, /ownTime: \{ color: '#dcebe2' \}/);
  assert.match(chat, /send: \{[^\n]*backgroundColor: '#ffd21f'/);
});

test('buyer and seller resolve the opposite verified participant only', () => {
  const chat = {buyer_id: 'buyer', seller_id: 'seller'};
  assert.deepEqual(conversationPeer(chat, 'buyer'), {id: 'seller', role: 'Seller'});
  assert.deepEqual(conversationPeer(chat, 'seller'), {id: 'buyer', role: 'Buyer'});
  assert.equal(conversationPeer(chat, 'stranger'), null);
  assert.equal(conversationPeer({buyer_id: 'same', seller_id: 'same'}, 'same'), null);
  assert.equal(conversationPeer({buyer_id: 'buyer', seller_id: ''}, 'buyer'), null);
});
test('names are normalized only from profile text', () => {
  assert.equal(publicPeerName('  Nura  '), 'Nura');
  for (const name of ['', ' ', null, undefined, {}, 'x', 'a'.repeat(61)]) assert.equal(publicPeerName(name), undefined);
});
test('authorized inbox refresh retains only the matching participant name', () => {
  const previous = [
    {id: 'a', peerId: 'p1', peerRole: 'Seller', peerName: 'Nura', thumbnail: 'old-photo', last_text: 'old'},
    {id: 'b', peerId: 'p2', peerRole: 'Buyer', peerName: 'Changed'},
    {id: 'gone', peerId: 'p3', peerRole: 'Buyer', peerName: 'Gone'},
  ];
  const next = [
    {id: 'a', peerId: 'p1', peerRole: 'Seller', last_text: 'new'},
    {id: 'b', peerId: 'p4', peerRole: 'Buyer', last_text: 'new'},
    {id: 'new', peerId: 'p3', peerRole: 'Buyer', last_text: 'new'},
  ];
  assert.deepEqual(retainAuthorizedPeerNames(previous, next), [{...next[0], peerName:'Nura'}, next[1], next[2]]);
  assert.deepEqual(retainAuthorizedPeerNames(previous, []), []);
});
test('incoming message bubble labels only the verified other participant and never the product', () => {
  const source = readFileSync(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
  const bubble = source.slice(source.indexOf('renderItem={({ item })'));
  assert.match(bubble, /item\.sender_id === peer && context\.peerId === peer \? <Text style=\{styles\.senderName\}[^>]*>\{context\.name \|\| t\(context\.role \|\| "Marketplace chat"\)\}/);
  assert.doesNotMatch(source, /context\.name \|\| context\.title/);
  assert.match(source, /name: previous\.peerId === peerId \? previous\.name : undefined/);
  assert.ok(source.indexOf("client.from('profiles')") < source.indexOf("client.from('listings')"));
  const inbox = readFileSync(new URL('../mobile/src/app/inbox.jsx', import.meta.url), 'utf8');
  assert.match(inbox, /item\.peerName \|\| t\(item\.peerRole\)/);
  assert.doesNotMatch(inbox, /item\.peerName \|\| item\.title/);
  assert.ok(inbox.indexOf("client.from('profiles')") < inbox.indexOf("client.from('listings')"));
});
