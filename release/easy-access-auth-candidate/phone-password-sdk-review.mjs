// Manual offline SDK integration test. Run AFTER installing mobile dependencies:
// node --test release/easy-access-auth-candidate/phone-password-sdk-review.mjs
// No real network requests are possible through the supplied fetch. This tests
// SDK serialization/response handling, not actual Supabase Auth server policy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createPhonePasswordCandidate } from './phone-password.mjs';

const require = createRequire(import.meta.url);
const { GoTrueClient } = require('../../mobile/node_modules/@supabase/auth-js');
const sdkVersion = require('../../mobile/node_modules/@supabase/auth-js/package.json').version;
const uid = '11111111-1111-4111-8111-111111111111';
const phone = '+16045550100'; // fictional, never sent
const password = 'an offline review only password';
const captchaToken = 'offline-captcha';
const pending = {
  id: uid, aud: 'authenticated', role: 'authenticated', email: '',
  phone: phone.slice(1), app_metadata: { provider: 'phone', providers: ['phone'] },
  user_metadata: {}, phone_confirmed_at: null, created_at: '2026-12-30T00:00:00Z',
};
const confirmed = { ...pending, phone_confirmed_at: '2026-12-30T00:02:00Z' };
const fakeJWT = () => [JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' }),
  'fixture-not-a-signature'].map(s => Buffer.from(s).toString('base64url')).join('.');
const session = user => ({ access_token: fakeJWT(), refresh_token: 'fixture-no-real-token',
  expires_in: 3600, token_type: 'bearer', user });
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json' },
});

function harness(routes) {
  const calls = [];
  const fakeFetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    assert.equal(url.origin, 'https://banana-sdk-review.invalid');
    const path = url.pathname + url.search;
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method, path, body });
    const handler = routes[path];
    if (!handler) throw new Error('Unexpected offline request: ' + path);
    return handler(body);
  };
  const auth = new GoTrueClient({
    url: 'https://banana-sdk-review.invalid/auth/v1',
    fetch: fakeFetch, autoRefreshToken: false, persistSession: false,
    detectSessionInUrl: false, storageKey: 'banana-offline-' + crypto.randomUUID(),
  });
  return { auth, flow: createPhonePasswordCandidate({ auth, enabled: true }), calls };
}
test('installed SDK version is explicit: ' + sdkVersion, () => assert.match(sdkVersion, /^2\./));
test('real SDK serializes signup and verification; no email or extra OTP endpoint', async () => {
  const h = harness({
    '/auth/v1/signup': () => json(pending),
    '/auth/v1/verify': () => json(session(confirmed)),
  });
  const challenge = await h.flow.signUp({ phone, password, accepted: true, captchaToken });
  assert.deepEqual(challenge, { phone, userId: uid });
  assert.equal((await h.auth.getSession()).data.session, null);
  const result = await h.flow.confirmSignUp({ challenge, code: '012345' });
  assert.deepEqual(result, { userId: uid });
  assert.deepEqual(h.calls.map(c => c.path), ['/auth/v1/signup', '/auth/v1/verify']);
  const [signup, verify] = h.calls;
  assert.equal(signup.method, 'POST');
  assert.equal(signup.body.phone, phone);
  assert.equal(signup.body.password, password);
  assert.equal(signup.body.channel, 'sms');
  assert.equal(signup.body.gotrue_meta_security.captcha_token, captchaToken);
  assert.equal(signup.body.data.minimum_age_confirmed, true);
  assert.equal('email' in signup.body, false);
  assert.equal(verify.body.phone, phone);
  assert.equal(verify.body.token, '012345');
  assert.equal(verify.body.type, 'sms');
});
test('ordinary login through real SDK uses only password grant', async () => {
  const h = harness({ '/auth/v1/token?grant_type=password': () => json(session(confirmed)) });
  assert.deepEqual(await h.flow.signIn({ phone, password, captchaToken }), { userId: uid });
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].path, '/auth/v1/token?grant_type=password');
  assert.equal(h.calls[0].body.phone, phone);
  assert.equal(h.calls[0].body.password, password);
  assert.equal(h.calls[0].body.gotrue_meta_security.captcha_token, captchaToken);
  assert.equal('email' in h.calls[0].body, false);
});
test('wrong password from provider is not retried using SMS', async () => {
  const h = harness({
    '/auth/v1/token?grant_type=password': () => json({ code: 'invalid_credentials', message: 'fixture wrong password' }, 400),
  });
  await assert.rejects(h.flow.signIn({ phone, password, captchaToken }), { message: 'Could not complete phone account request' });
  assert.deepEqual(h.calls.map(c => c.path), ['/auth/v1/token?grant_type=password']);
  assert.equal((await h.auth.getSession()).data.session, null);
});
test('unconfirmed signup response with an unexpected session is rejected and cleared', async () => {
  const h = harness({
    '/auth/v1/signup': () => json(session(pending)),
    '/auth/v1/logout?scope=local': () => new Response(null, { status: 204 }),
  });
  await assert.rejects(h.flow.signUp({ phone, password, accepted: true, captchaToken }));
  assert.deepEqual(h.calls.map(c => c.path), ['/auth/v1/signup', '/auth/v1/logout?scope=local']);
  assert.equal((await h.auth.getSession()).data.session, null);
});
