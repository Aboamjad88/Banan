import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { submitConfirmedChatSafetyAction } from '../mobile/src/chatSafetyApi.js';

const owner = '00000000-0000-4000-8000-000000000001';
const peer = '00000000-0000-4000-8000-000000000002';
const message = '00000000-0000-4000-8000-000000000003';
const report = { kind: 'report', messageId: message };
const block = { kind: 'block', peerId: peer };

function fixture() {
  const calls = [];
  let active = true;
  const session = { user: { id: owner }, access_token: 'fictional-token' };
  const client = {
    auth: {
      async getSession() { calls.push('session'); return { data: { session }, error: null }; },
      async getUser(token) { calls.push(['verify', token]); return { data: { user: { id: owner } }, error: null }; },
    },
    rpc() { throw Error('shared RPC forbidden'); },
    from() { throw Error('shared write forbidden'); },
  };
  let result = { error: null };
  const factory = token => {
    calls.push(['pin', token]);
    return {
      rpc(name, params) { calls.push([name, params, token]); return result; },
      from(table) { return { insert(row) { calls.push([table, row, token]); return result; } }; },
    };
  };
  return { calls, session, client, factory, deactivate() { active = false; },
    result(value) { result = value; },
    submit: action => submitConfirmedChatSafetyAction(client, factory, owner, action, () => active) };
}

test('report is attributed to the verified account and not sent via the shared client', async () => {
  const f = fixture();
  await f.submit(report);
  assert.deepEqual(f.calls, ['session', ['verify', 'fictional-token'], 'session', ['pin', 'fictional-token'],
    ['banana_report_message', { p_message_id: message }, 'fictional-token']]);
});
test('block is pinned and scoped to the confirmed blocker and peer; exact duplicate is idempotent', async () => {
  const f = fixture();
  f.result({ error: { code: '23505' } });
  await f.submit(block);
  assert.deepEqual(f.calls.at(-1), ['banana_user_blocks', { blocker_id: owner, blocked_id: peer }, 'fictional-token']);
});
test('unsupported action, self-block and invalid targets are rejected before auth', async () => {
  for (const action of [null, {}, { kind: 'report', messageId: 'invalid' }, { kind: 'block', peerId: owner }, { kind: 'block', peerId: '../peer' }]) {
    const f = fixture();
    await assert.rejects(f.submit(action), /Invalid chat safety action/);
    assert.deepEqual(f.calls, []);
  }
});
test('expired confirmation does not read credentials or write data', async () => {
  const f = fixture();
  f.deactivate();
  await assert.rejects(f.submit(report), /confirmation expired/);
  assert.deepEqual(f.calls, []);
});
test('changed local account or failed local session refuses report and block', async () => {
  for (const action of [report, block]) {
    const f = fixture();
    f.session.user.id = peer;
    await assert.rejects(f.submit(action), /session unavailable/);
    assert.deepEqual(f.calls, ['session']);
  }
});
test('server verification mismatch, denial or backgrounding during verification refuses mutation', async () => {
  for (const kind of ['wrong-user', 'denied', 'background']) {
    const f = fixture();
    f.client.auth.getUser = async () => {
      if (kind === 'background') f.deactivate();
      return { data: { user: { id: kind === 'wrong-user' ? peer : owner } }, error: kind === 'denied' ? Error('network') : null };
    };
    await assert.rejects(f.submit(report), /account not verified/);
    assert(!f.calls.some(c => Array.isArray(c) && c[0] === 'pin'));
  }
});
test('same-account token replacement or switched account after verification prevents dispatch', async () => {
  for (const kind of ['token', 'user']) {
    const f = fixture();
    f.client.auth.getUser = async () => {
      if (kind === 'token') f.session.access_token = 'fresh-fictional-token';
      else f.session.user.id = peer;
      return { data: { user: { id: owner } }, error: null };
    };
    await assert.rejects(f.submit(block), /confirmation expired/);
    assert(!f.calls.some(c => Array.isArray(c) && c[0] === 'pin'));
  }
});
test('failed report and nonduplicate block errors do not return success', async () => {
  for (const action of [report, block]) {
    const f = fixture();
    const error = { code: '42501' };
    f.result({ error });
    await assert.rejects(f.submit(action), e => e === error);
  }
});

test('native factory retains the exact token without persisting or refreshing a session', async () => {
  const backend = await readFile(new URL('../mobile/src/backend.js', import.meta.url), 'utf8');
  const source = backend.match(/export function createChatSafetyClient\(token\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(source);
  const create = new Function('createClient', 'url', 'key', source.replace('export function', 'function') +
    '\nreturn createChatSafetyClient;')((url, key, options) => ({ url, key, options }), 'https://test.example.invalid', 'fictional-key');
  const bound = create('fictional-token');
  assert.equal(await bound.options.accessToken(), 'fictional-token');
  assert.deepEqual(bound.options.auth, { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false });
  assert.throws(() => create(''), /session unavailable/);
});

const source = await readFile(new URL('../mobile/src/app/chat/[id].jsx', import.meta.url), 'utf8');
const section = source.slice(source.indexOf('  function confirmSafetyAction(action)'), source.indexOf('\n  /** @param {string} messageId */'));
function dialogFixture(submit) {
  const dialogs = [], notices = [], navigation = [], busy = [];
  const pending = { current: false }, generation = { current: 1 }, gate = { current: { active: true, version: 1 } };
  const inputs = {
    backend: {}, userId: owner, pending, generation, gate, isPrivateViewCurrent: (g, epoch) => g.active && g.version === epoch,
    setBusy: value => busy.push(value), setNotice: value => notices.push(value),
    Alert: { alert: (title, body, buttons, options) => dialogs.push({ title, buttons, options }) },
    router: { dismissTo: path => navigation.push(path) },
    createChatSafetyClient: () => {}, submitConfirmedChatSafetyAction: submit,
  };
  const confirm = new Function(...Object.keys(inputs), section + '\nreturn confirmSafetyAction;')(...Object.values(inputs));
  return { dialogs, notices, navigation, busy, pending, generation, gate, confirm };
}
test('one report or block dialog at a time; cancel releases the lock', () => {
  const f = dialogFixture(async () => { throw Error('unexpected submit'); });
  f.confirm(report); f.confirm(block);
  assert.equal(f.dialogs.length, 1);
  f.dialogs[0].buttons[0].onPress();
  assert.equal(f.pending.current, false);
  f.confirm(block);
  assert.equal(f.dialogs.length, 2);
  f.dialogs[1].options.onDismiss();
  assert.equal(f.pending.current, false);
});
test('double-confirmation cannot submit twice and stale in-flight results do not render', async () => {
  let complete, count = 0;
  const f = dialogFixture(() => { count++; return new Promise(resolve => { complete = resolve; }); });
  f.confirm(report);
  const onPress = f.dialogs[0].buttons[1].onPress;
  const first = onPress();
  await onPress();
  f.dialogs[0].options.onDismiss();
  assert.equal(f.pending.current, true);
  assert.equal(count, 1);
  f.gate.current.active = false;
  complete();
  await first;
  assert.deepEqual(f.notices, []);
  assert.equal(f.pending.current, false);
});
test('stale confirmations never dispatch, current successful block navigates to inbox', async () => {
  let count = 0;
  const f = dialogFixture(async () => { count++; });
  f.confirm(block); f.generation.current++;
  await f.dialogs[0].buttons[1].onPress();
  assert.equal(count, 0);
  f.confirm(block);
  await f.dialogs[1].buttons[1].onPress();
  assert.equal(count, 1);
  assert.deepEqual(f.navigation, ['/inbox']);
});
