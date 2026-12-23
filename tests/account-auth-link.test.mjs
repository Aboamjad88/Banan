import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAccountAuthLink, startAccountAuthExchange } from '../mobile/src/accountAuthLink.js';

const target = 'bananamarket-test://account';

test('accepts only the exact app callback and a single PKCE code', () => {
  assert.deepEqual(parseAccountAuthLink(target + '?code=example', target),
    { kind: 'code', code: 'example', flowId: null });
  assert.deepEqual(parseAccountAuthLink(target + '?code=example&sb_flow_id=flow_1234', target),
    { kind: 'code', code: 'example', flowId: 'flow_1234' });
  for (const url of ['https://example.com/account?code=x', 'bananamarket://account?code=x',
    'bananamarket-test://account/other?code=x', 'bananamarket-test://user@account?code=x']) {
    assert.equal(parseAccountAuthLink(url, target), null);
  }
  assert.deepEqual(parseAccountAuthLink(target + '?code=a&code=b', target), { kind: 'error' });
  assert.deepEqual(parseAccountAuthLink(target + '?code=a&sb_flow_id=bad', target), { kind: 'error' });
  const dev = 'exp://127.0.0.1:8081/--/account';
  assert.equal(parseAccountAuthLink(dev + '?code=x', dev)?.kind, 'code');
});

test('handles expired links and rejects token fragments without exposing provider details', () => {
  assert.deepEqual(parseAccountAuthLink(target + '#error=access_denied&error_description=private', target),
    { kind: 'error' });
  assert.deepEqual(parseAccountAuthLink(target + '?code=a#access_token=private', target), { kind: 'error' });
  assert.equal(parseAccountAuthLink(target, target), null);
});

test('shares an in-flight exchange across remounts and preserves recovery', async () => {
  let listener, calls = 0, unsubscribed = 0, finish;
  const auth = {
    onAuthStateChange: callback => {
      listener = callback;
      return { data: { subscription: { unsubscribe: () => { unsubscribed++; } } } };
    },
    exchangeCodeForSession: async (code, options) => {
      calls++;
      assert.equal(code, 'recovery-fixture');
      assert.deepEqual(options, { flowId: 'flow_1234' });
      await new Promise(resolve => { finish = resolve; });
      listener('PASSWORD_RECOVERY');
      return { data: { session: {} }, error: null };
    },
  };
  const first = startAccountAuthExchange(auth, 'recovery-fixture', 'flow_1234');
  const remount = startAccountAuthExchange(auth, 'recovery-fixture', 'flow_1234');
  assert.equal(first, remount);
  finish();
  assert.equal(await remount.promise, 'recovery');
  assert.equal(calls, 1);
  assert.equal(unsubscribed, 1);
  remount.delivered = true;
  assert.equal(startAccountAuthExchange(auth, 'recovery-fixture', 'flow_1234').delivered, true);
});

test('confirmation and failed exchanges return safe results and unsubscribe', async () => {
  let unsubscribed = 0;
  const base = { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => { unsubscribed++; } } } }) };
  const good = startAccountAuthExchange({ ...base, exchangeCodeForSession: async () =>
    ({ data: { session: {} }, error: null }) }, 'confirmation-fixture', null);
  const bad = startAccountAuthExchange({ ...base, exchangeCodeForSession: async () => {
    throw Error('private provider detail');
  } }, 'invalid-fixture', null);
  assert.equal(await good.promise, 'confirmed');
  assert.equal(await bad.promise, 'invalid');
  assert.equal(unsubscribed, 2);
});
