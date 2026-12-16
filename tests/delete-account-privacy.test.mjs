import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const html = await readFile(new URL('../delete-account.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

function setup(config, loginError = null) {
  const calls = [];
  const button = { disabled: false };
  const form = { hidden: true, reset() {}, querySelector() { return button; } };
  const status = {};
  const client = {
    auth: {
      async signInWithPassword() { calls.push('login'); return { error: loginError, data: loginError ? null : { session: { user: { id: 'test-user' } } } }; },
      async signOut() { calls.push('signout'); },
    },
    async rpc(name) { calls.push(name); return { data: '2026-12-16T12:00:00Z' }; },
  };
  runInNewContext(script, {
    document: { querySelector: key => key === '#request' ? form : status },
    window: { BANANA_ADMIN_CONFIG: config, confirm: () => true,
      supabase: { createClient() { calls.push('client'); return client; } } },
    FormData: class { get(key) { return key === 'email' ? 'test@example.com' : 'test-password'; } },
  });
  return { calls, form, status, client };
}

test('deletion preview refuses missing, production and secret-key configuration', () => {
  for (const config of [undefined, { url: 'https://example.supabase.co', anonKey: 'sb_publishable_test' },
    { url: 'https://cfusfmmlvifkfjymhexo.supabase.co', anonKey: 'sb_secret_test' }]) {
    const { calls, form, status } = setup(config);
    assert.deepEqual(calls, []);
    assert.equal(form.hidden, true);
    assert.match(status.textContent, /Banana-Test/);
  }
});

test('deletion requests require successful sign-in and clear the session', async () => {
  const config = { url: 'https://cfusfmmlvifkfjymhexo.supabase.co', anonKey: 'sb_publishable_test' };
  for (const error of [null, { message: 'Denied' }]) {
    const { calls, form } = setup(config, error);
    await form.onsubmit({ preventDefault() {} });
    assert.deepEqual(calls, error ? ['client', 'login', 'signout']
      : ['client', 'login', 'banana_request_account_deletion', 'signout']);
  }
});

test('deletion preview prevents overlapping requests until sign-out finishes', async () => {
  const calls = [];
  let releaseLogin;
  const login = new Promise(resolve => { releaseLogin = resolve; });
  const button = { disabled: false };
  const form = { hidden: true, reset() {}, querySelector() { return button; } };
  const status = {};
  const client = {
    auth: {
      async signInWithPassword() { calls.push('login'); return login; },
      async signOut() { calls.push('signout'); },
    },
    async rpc(name) { calls.push(name); return { data: '2026-12-16T12:00:00Z' }; },
  };
  runInNewContext(script, {
    document: { querySelector: key => key === '#request' ? form : status },
    window: { BANANA_ADMIN_CONFIG: { url: 'https://cfusfmmlvifkfjymhexo.supabase.co', anonKey: 'sb_publishable_test' },
      confirm: () => true, supabase: { createClient: () => client } },
    FormData: class { get(key) { return key === 'email' ? 'test@example.com' : 'test-password'; } },
  });
  const event = { preventDefault() {} };
  const first = form.onsubmit(event);
  await form.onsubmit(event);
  assert.deepEqual(calls, ['login']);
  assert.equal(button.disabled, true);
  releaseLogin({ data: { session: { user: { id: 'test-user' } } } });
  await first;
  assert.deepEqual(calls, ['login', 'banana_request_account_deletion', 'signout']);
  await form.onsubmit(event);
  assert.equal(calls.length, 3);
});

test('deletion preview does not claim success without a confirmed request timestamp', async () => {
  const config = { url: 'https://cfusfmmlvifkfjymhexo.supabase.co', anonKey: 'sb_publishable_test' };
  const { form, status, client } = setup(config);
  client.rpc = async () => ({ data: null });
  await form.onsubmit({ preventDefault() {} });
  assert.equal(form.hidden, false);
  assert.match(status.textContent, /Could not submit/);
});

test('a failed local sign-out hides the form and asks for a reload', async () => {
  const config = { url: 'https://cfusfmmlvifkfjymhexo.supabase.co', anonKey: 'sb_publishable_test' };
  const { form, status, client } = setup(config);
  client.auth.signOut = async () => ({ error: { message: 'Unavailable' } });
  await form.onsubmit({ preventDefault() {} });
  assert.equal(form.hidden, true);
  assert.match(status.textContent, /request was received/);
  assert.match(status.textContent, /Reload this page/);
});
