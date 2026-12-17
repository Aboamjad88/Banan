import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { moderationResult } from '../mobile/src/moderationApi.js';

const source = await readFile(new URL('../mobile/src/app/moderation.jsx', import.meta.url), 'utf8');
const callbacks = source.slice(source.indexOf('  const clear = useCallback'), source.indexOf('  useFocusEffect(useCallback'));
const confirm = source.slice(source.indexOf('  function confirmAction('), source.indexOf('  /** @param {Queue} next */'));
assert.ok(callbacks.includes('const failed') && confirm.includes('function confirmAction'));

// Run the screen's actual confirmation and state-clearing callbacks with
// simulated React state and server outcomes; no real user data or RPCs.
function harness(moderationAction) {
  const state = { items: ['private report'], cursor: { id: 'next' }, allowed: true,
    busy: false, status: '', notice: '', request: 0 };
  let prompt;
  const context = {
    backend: {}, allowed: true, pending: { current: false }, active: { current: true },
    generation: { current: 5 }, moderationAction, moderationResult, useCallback: fn => fn,
    Alert: { alert(_title, _message, buttons) { prompt = buttons.at(-1).onPress; } },
  };
  for (const key of Object.keys(state)) {
    context['set' + key[0].toUpperCase() + key.slice(1)] = value => {
      state[key] = typeof value === 'function' ? value(state[key]) : value;
    };
  }
  const screen = runInNewContext(callbacks + '\n' + confirm + '\n({ clear, confirmAction })', context);
  return { state, context, screen, confirmPrompt: () => prompt() };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('moderator action errors hide cached reports, reset pagination, and require refresh', async () => {
  for (const error of [{ code: '42501' }, { code: 'PGRST301' }, new Error('Network unavailable'),
    { code: '55000' }, { code: '22023' }]) {
    const h = harness(async () => { throw error; });
    h.screen.confirmAction('close', { id: '123' }, () => true);
    await flush();
    assert.equal(h.state.items.length, 0);
    assert.equal(h.state.cursor, null);
    assert.equal(h.state.allowed, false);
    assert.equal(h.state.busy, false);
    assert.equal(h.context.pending.current, false);
    assert.equal(h.context.generation.current, 6);
    assert.equal(h.state.request, 0);
    assert.match(h.state.status, /Moderator access required|Refresh to verify access/);
    if (error.code === '55000') assert.match(h.state.notice, /cleanup still exists/);
    if (error.code === '22023') assert.match(h.state.notice, /Refresh before reviewing/);
  }
});

test('successful moderation requests a fresh server-authorized queue', async () => {
  const h = harness(async () => true);
  h.screen.confirmAction('close', { id: '123' }, () => true);
  await flush();
  assert.equal(h.state.request, 1);
  assert.equal(h.state.notice, 'Message report closed.');
  assert.equal(h.state.busy, false);
});

test('stale moderation action errors cannot hide a newer queue', async () => {
  let reject;
  const h = harness(() => new Promise((_, fail) => { reject = fail; }));
  h.screen.confirmAction('close', { id: '123' }, () => true);
  h.screen.clear();
  h.state.items = ['new queue'];
  h.state.allowed = true;
  h.state.status = '';
  reject(new Error('stale failure'));
  await flush();
  assert.deepEqual(h.state.items, ['new queue']);
  assert.equal(h.state.allowed, true);
  assert.equal(h.state.status, '');
});

test('a confirmation opened before access was cleared cannot perform an action', async () => {
  let calls = 0;
  const h = harness(async () => { calls++; return true; });
  h.screen.confirmAction('remove', { id: '123' }, () => true);
  h.screen.clear();
  h.confirmPrompt();
  await flush();
  assert.equal(calls, 0);
});
