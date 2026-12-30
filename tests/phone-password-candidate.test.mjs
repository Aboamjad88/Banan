import test from 'node:test';
import assert from 'node:assert/strict';
import { createPhonePasswordCandidate, maySendInitialPhoneCode, PHONE_PASSWORD_MIN } from '../release/easy-access-auth-candidate/phone-password.mjs';

const phone = '+16045550100'; // fictional NANP test fixture; never sent
const secondPhone = '+16045550101';
const password = 'fixture phrase password';
const pending = { id: 'fixture-1', phone: phone.slice(1), phone_confirmed_at: null };
const confirmed = { ...pending, phone_confirmed_at: '2026-12-30T00:00:00Z' };
const data = user => ({ user, session: { user } });
const signup = { phone, password, accepted: true, captchaToken: 'fixture-captcha' };
const signin = { phone, password, captchaToken: 'fixture-captcha' };
function fixture(overrides = {}, enabled = true) {
  const calls = [];
  const auth = {
    signUp: async params => { calls.push(['signup', params]); return { data: { user: pending, session: null }, error: null }; },
    verifyOtp: async params => { calls.push(['verify', params]); return { data: data(confirmed), error: null }; },
    signInWithPassword: async params => { calls.push(['password', params]); return { data: data(confirmed), error: null }; },
    signOut: async params => { calls.push(['signout', params]); return { error: null }; },
    ...overrides,
  };
  return { calls, flow: createPhonePasswordCandidate({ auth, enabled }) };
}
test('feature is disabled by default and all operations fail without provider calls', async () => {
  const f = fixture({}, false);
  await assert.rejects(f.flow.signUp(signup));
  await assert.rejects(f.flow.confirmSignUp({ challenge: { phone, userId: pending.id }, code: '123456' }));
  await assert.rejects(f.flow.signIn(signin));
  assert.deepEqual(f.calls, []);
});
test('signup uses canonical global number, password, SMS and existing registration attestation', async () => {
  const f = fixture();
  const challenge = await f.flow.signUp({ ...signup, phone: ' +1 (604) 555-0100 ' });
  assert.deepEqual(challenge, { phone, userId: pending.id });
  assert.equal(f.calls.length, 1);
  const payload = f.calls[0][1];
  assert.equal(payload.phone, phone);
  assert.equal(payload.password, password);
  assert.equal(payload.options.channel, 'sms');
  assert.equal(payload.options.captchaToken, signup.captchaToken);
  assert.equal(payload.options.data.minimum_age_confirmed, true);
  assert.equal(payload.options.data.legal_capacity_confirmed, true);
  assert.ok(payload.options.data.terms_version_accepted);
  assert.ok(!('email' in payload));
  assert.ok(!('password' in challenge));
});
test('invalid signup, rejected terms, missing CAPTCHA and weak password never contact provider', async () => {
  const f = fixture();
  for (const p of [{ phone: '6045550100' }, { phone: '+252' }, { accepted: false },
    { captchaToken: '' }, { password: 'x'.repeat(PHONE_PASSWORD_MIN - 1) },
    { password: '💛'.repeat(20) }, { password: ' '.repeat(20) }]) {
    await assert.rejects(f.flow.signUp({ ...signup, ...p }));
  }
  assert.deepEqual(f.calls, []);
});
test('unexpected automatic signup session is rejected and locally signed out', async () => {
  let signedOut = 0;
  const f = fixture({ signUp: async () => ({ data: data(confirmed), error: null }),
    signOut: async () => { signedOut++; } });
  await assert.rejects(f.flow.signUp(signup));
  assert.equal(signedOut, 1);
});
test('initial verification must match exact phone and user, and must be confirmed', async () => {
  const f = fixture();
  const challenge = await f.flow.signUp(signup);
  const result = await f.flow.confirmSignUp({ challenge, code: '012345' });
  assert.deepEqual(result, { userId: pending.id });
  assert.deepEqual(f.calls[1], ['verify', { phone, token: '012345', type: 'sms' }]);
});
test('malformed OTP and invalid challenge are rejected without a provider call', async () => {
  const f = fixture();
  await assert.rejects(f.flow.confirmSignUp({ challenge: { phone, userId: pending.id }, code: '12' }));
  await assert.rejects(f.flow.confirmSignUp({ challenge: { phone: secondPhone }, code: '123456' }));
  assert.deepEqual(f.calls, []);
});
test('confirmation fails closed for a different account, wrong phone, or missing verification', async () => {
  for (const user of [{ ...confirmed, id: 'other' }, { ...confirmed, phone: secondPhone }, pending]) {
    let signedOut = 0;
    const f = fixture({ verifyOtp: async () => ({ data: data(user), error: null }),
      signOut: async () => { signedOut++; } });
    await assert.rejects(f.flow.confirmSignUp({ challenge: { phone, userId: pending.id }, code: '123456' }));
    assert.equal(signedOut, 1);
  }
});
test('normal sign-in calls password API exactly once and requests no SMS or email', async () => {
  const f = fixture();
  assert.deepEqual(await f.flow.signIn(signin), { userId: pending.id });
  assert.deepEqual(f.calls, [['password', { phone, password, options: { captchaToken: signin.captchaToken } }]]);
});
test('invalid password sign-in gives generic failure and never falls back to OTP', async () => {
  const f = fixture({ signInWithPassword: async () => ({ data: null, error: new Error('internal provider detail') }) });
  await assert.rejects(f.flow.signIn(signin), { message: 'Could not complete phone account request' });
});
test('server SMS policy rejects recycled confirmed numbers, unverified hook, unapproved budget and wrong identity', () => {
  const account = { id: pending.id, phone, phoneConfirmed: false };
  const reservation = { accountId: pending.id, phone, purpose: 'initial_signup', state: 'reserved',
    expiresAt: 200, budgetApproved: true, rateLimitApproved: true };
  const base = { verifiedHook: true, account, reservation, now: 100 };
  assert.equal(maySendInitialPhoneCode(base), true);
  for (const patch of [{ verifiedHook: false }, { now: 200 },
    { account: { ...account, phoneConfirmed: true } }, { account: { ...account, phoneConfirmed: undefined } },
    { reservation: { ...reservation, purpose: 'login' } },
    { reservation: { ...reservation, state: 'consumed' } },
    { reservation: { ...reservation, phone: secondPhone } },
    { reservation: { ...reservation, accountId: 'other' } },
    { reservation: { ...reservation, budgetApproved: false } },
    { reservation: { ...reservation, rateLimitApproved: false } }]) {
    assert.equal(maySendInitialPhoneCode({ ...base, ...patch }), false);
  }
});
