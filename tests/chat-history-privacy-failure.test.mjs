import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { isPrivateViewCurrent } from '../mobile/src/privateViewGate.js';

const source = await readFile(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');

// Exercise the actual screen callbacks without React Native, a network, or real messages.
const hideSource = source.match(/const hide = useCallback\((\(\) => \{[\s\S]*?\n  \}), \[\]\);/)?.[1];
const olderSource = source.match(/  (async function loadOlder\(\) \{[\s\S]*?\n  \})\n/)?.[1];
assert.ok(hideSource && olderSource, 'Chat privacy callbacks must be present');

function harness(fetchMessagePage, failMark = false) {
  const readCalls = [];
  const state = {
    items: ['recent'], older: ['older'], cursor: { id: 'cursor' },
    peer: 'peer', context: { name: 'Private peer', thumbnail: 'private-cover' }, archived: false, text: 'draft', notice: '', loadingOlder: false,
  };
  const context = {
    backend: {}, id: 'chat', userId: 'buyer', cursor: state.cursor, loadingOlder: false,
    markLoadedRead: async (_client, user, rows, valid) => {
      if (valid()) readCalls.push({user, rows: Array.from(rows)});
      if (failMark) throw new Error('Read marker unavailable');
    },
    gate: { current: { active: true, version: 1 } },
    generation: { current: 3 }, historyRequest: { current: 4 },
    historyDepth: { current: 2 }, refreshingHistory: { current: false },
    attempt: { current: { body: 'draft' } }, isPrivateViewCurrent, fetchMessagePage,
  };
  for (const key of Object.keys(state)) {
    context['set' + key[0].toUpperCase() + key.slice(1)] = value => {
      state[key] = typeof value === 'function' ? value(state[key]) : value;
    };
  }
  context.hide = runInNewContext('(' + hideSource + ')', context);
  return { state, context, readCalls, load: runInNewContext('(' + olderSource + ')', context) };
}

function assertHidden({ state, context }) {
  assert.equal(state.items.length, 0);
  assert.equal(state.older.length, 0);
  assert.equal(state.cursor, null);
  assert.equal(state.peer, '');
  assert.equal(Object.keys(state.context).length, 0);
  assert.equal(state.text, '');
  assert.equal(state.loadingOlder, false);
  assert.equal(context.attempt.current, null);
  assert.equal(context.historyDepth.current, 1);
  assert.equal(context.generation.current, 4);
  assert.equal(context.historyRequest.current, 6);
  assert.match(state.notice, /Pull down to retry/);
}

test('older-history denial or network failure clears visible private state and invalidates pending reads', async () => {
  for (const error of [{ code: '42501' }, new Error('Network unavailable')]) {
    const screen = harness(async () => { throw error; });
    await screen.load();
    assertHidden(screen);
  }
});

test('unexpected empty older page also clears private state', async () => {
  const screen = harness(async () => ({ items: [], next: null }));
  await screen.load();
  assertHidden(screen);
});

test('successful older page preserves chronological history and reaches the end', async () => {
  const screen = harness(async () => ({ items: ['oldest'], next: null }));
  await screen.load();
  assert.deepEqual(Array.from(screen.state.older), ['oldest', 'older']);
  assert.deepEqual(screen.state.items, ['recent']);
  assert.equal(screen.state.cursor, null);
  assert.equal(screen.context.historyDepth.current, 3);
  assert.deepEqual(screen.readCalls, [{user: 'buyer',rows: ['oldest']}]);
  assert.equal(screen.state.text, 'draft');
  assert.equal(screen.state.loadingOlder, false);
});

test('a stale paging failure cannot hide a newer conversation refresh', async () => {
  let reject;
  const screen = harness(() => new Promise((_, fail) => { reject = fail; }));
  const pending = screen.load();
  screen.context.historyRequest.current++;
  screen.state.items = ['fresh'];
  screen.state.notice = '';
  reject(new Error('stale failure'));
  await pending;
  assert.deepEqual(screen.state.items, ['fresh']);
  assert.equal(screen.state.text, 'draft');
  assert.equal(screen.state.notice, '');
});

test('an older-page response arriving after the view is hidden cannot restore messages', async () => {
  let resolve;
  const screen = harness(() => new Promise(done => { resolve = done; }));
  const pending = screen.load();
  screen.context.gate.current.active = false;
  screen.context.gate.current.version++;
  screen.context.hide();
  resolve({ items: ['private'], next: null });
  await pending;
  assert.equal(screen.state.items.length, 0);
  assert.equal(screen.state.older.length, 0);
  assert.equal(screen.state.cursor, null);
  assert.equal(screen.state.notice, 'Conversation hidden.');
  assert.equal(Object.keys(screen.state.context).length, 0);
  assert.deepEqual(screen.readCalls, []);
});

test('unavailable read-marker writes do not discard otherwise authorized history', async () => {
  const screen = harness(async () => ({items:['oldest'],next:null}), true);
  await screen.load();
  assert.deepEqual(Array.from(screen.state.older), ['oldest','older']);
  assert.deepEqual(screen.state.items, ['recent']);
  assert.equal(screen.state.notice, '');
});
