import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  normalizePhoneNumber, validPhoneCode, phoneAuthEnabled, phoneCooldownSeconds,
  requestPhoneCode as requestPhoneCodeActual, verifyPhoneCode, PHONE_CODE_COOLDOWN_MS, createPhoneRequestThrottle,
} from '../mobile/src/phoneAuth.js';

const testUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const phone = '+252610000000';
const siteKey = '12345678-1234-1234-1234-123456789abc';
const origin = 'https://captcha.example.com';
const requestPhoneCode = params => requestPhoneCodeActual({
  captchaToken: 'test-captcha-token', throttle: createPhoneRequestThrottle(), ...params,
});
const source = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('phone auth is explicitly opt-in and locked to Banana-Test', () => {
  assert.equal(phoneAuthEnabled('true', testUrl, siteKey, origin), true);
  for (const flag of [undefined, 'false', 'TRUE', '1', '']) {
    assert.equal(phoneAuthEnabled(flag, testUrl, siteKey, origin), false);
  }
  for (const url of [undefined, '', 'https://production.example', testUrl + '/']) {
    assert.equal(phoneAuthEnabled('true', url, siteKey, origin), false);
  }
  assert.match(source('../mobile/app.config.js'), /EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' && \(!staging \|\| profile === 'production'\)/);
});

test('Expo config rejects production or incorrect backend phone auth flags', () => {
  const require = createRequire(import.meta.url);
  const configure = require('../mobile/app.config.js');
  const names = ['EXPO_PUBLIC_PHONE_AUTH_ENABLED', 'EXPO_PUBLIC_SUPABASE_URL',
    'EAS_BUILD_PROFILE', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY', 'EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN'];
  const saved = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED = 'true';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://production.example';
    process.env.EAS_BUILD_PROFILE = 'preview';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_offline_validation';
    assert.throws(() => configure({ config: {} }), /only in Banana-Test/);
    process.env.EXPO_PUBLIC_SUPABASE_URL = testUrl;
    delete process.env.EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY;
    delete process.env.EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN;
    assert.throws(() => configure({ config: {} }), /CAPTCHA/);
    process.env.EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY = siteKey;
    process.env.EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN = origin;
    process.env.EAS_BUILD_PROFILE = 'production';
    assert.throws(() => configure({ config: {} }), /only in Banana-Test/);
    process.env.EAS_BUILD_PROFILE = 'preview';
    assert.equal(configure({ config: {} }).ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
    delete process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED;
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://production.example';
    process.env.EAS_BUILD_PROFILE = 'production';
    const unchanged = { name: 'Banana Marketplace' };
    assert.equal(configure({ config: unchanged }), unchanged);
  } finally {
    for (const name of names) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  }
});

test('international phone formatting is strict and never guesses a country code', () => {
  assert.equal(normalizePhoneNumber('+252 61 000 0000'), phone);
  assert.equal(normalizePhoneNumber(' +1 (604) 555-0100 '), '+16045550100');
  for (const value of ['610000000', '252610000000', '++252610000000', '+052610000000',
    '+252', '+1234567890123456', '+252610000000x1', '+252610000000;ext=1', '+252610000000\n+16045550100']) {
    assert.equal(normalizePhoneNumber(value), null);
  }
});

test('disabled, invalid and unaccepted signup requests never send SMS', async () => {
  let calls = 0;
  const auth = { signInWithOtp: async () => { calls++; return { error: null }; } };
  const base = { enabled: true, auth, phone, intent: 'signUp', accepted: true };
  for (const change of [{ enabled: false }, { phone: '610000000' }, { accepted: false },
    { accepted: 'true' }, { intent: 'unknown' }]) {
    await assert.rejects(requestPhoneCode({ ...base, ...change }));
  }
  assert.equal(calls, 0);
});

test('existing phone sign-in cannot silently create an account', async () => {
  let sent;
  const auth = { signInWithOtp: async value => { sent = value; return { error: null }; } };
  assert.equal(await requestPhoneCode({ enabled: true, auth, phone, intent: 'signIn', accepted: false }), phone);
  assert.deepEqual(sent, { phone, options: { shouldCreateUser: false, channel: 'sms', captchaToken: 'test-captcha-token' } });
});

test('phone signup sends the same age and policy self-attestation as email signup', async () => {
  let sent;
  const auth = { signInWithOtp: async value => { sent = value; return { error: null }; } };
  assert.equal(await requestPhoneCode({ enabled: true, auth, phone, intent: 'signUp', accepted: true }), phone);
  assert.equal(sent.phone, phone);
  assert.equal(sent.options.shouldCreateUser, true);
  assert.equal(sent.options.channel, 'sms');
  assert.equal(sent.options.captchaToken, 'test-captcha-token');
  assert.equal(sent.options.data.terms_version_accepted, '2026-12-15');
  assert.equal(sent.options.data.privacy_notice_version_acknowledged, '2026-12-15');
  assert.ok(Number.isFinite(Date.parse(sent.options.data.minimum_age_confirmed_at)));
  assert.equal(sent.options.data.minimum_age_confirmed, true);
  assert.equal(sent.options.data.legal_capacity_confirmed, true);
  assert.deepEqual(Object.keys(sent.options.data).sort(), [
    'legal_capacity_confirmed', 'minimum_age_confirmed', 'minimum_age_confirmed_at', 'privacy_notice_version_acknowledged', 'terms_version_accepted',
  ]);
});

test('provider failure does not create a verified challenge or expose provider error', async () => {
  const auth = { signInWithOtp: async () => ({ error: new Error('provider input or phone details') }) };
  await assert.rejects(requestPhoneCode({ enabled: true, auth, phone, intent: 'signIn', accepted: false }),
    { message: 'Could not request code' });
});

test('SMS verification rejects disabled or malformed requests before contacting backend', async () => {
  let calls = 0;
  const auth = { verifyOtp: async () => { calls++; return { data: { session: {} }, error: null }; } };
  const base = { enabled: true, auth, challengePhone: phone, token: '012345' };
  for (const change of [{ enabled: false }, { challengePhone: '' }, { challengePhone: '+252 610000000' },
    { token: '12345' }, { token: '1234567' }, { token: '12x456' }]) {
    await assert.rejects(verifyPhoneCode({ ...base, ...change }));
  }
  assert.equal(calls, 0);
  assert.equal(validPhoneCode('012345'), true);
});

test('SMS OTP is tied to the requested canonical phone and requires a resulting session', async () => {
  let sent;
  const user = { id: 'test-user', phone: phone.slice(1) };
  const session = { user, access_token: 'test-access', refresh_token: 'test-refresh' };
  const auth = { verifyOtp: async value => { sent = value; return { data: { session, user }, error: null }; } };
  await verifyPhoneCode({ enabled: true, auth, challengePhone: phone, token: '012345' });
  assert.deepEqual(sent, { phone, token: '012345', type: 'sms' });
  for (const response of [{ data: { session: null }, error: null },
    { data: { session: null }, error: new Error('invalid or expired') }]) {
    await assert.rejects(verifyPhoneCode({ enabled: true, auth: { verifyOtp: async () => response },
      challengePhone: phone, token: '012345' }), { message: 'Could not verify code' });
  }
});

test('local resend cooldown prevents immediate retry and rounds remaining duration up', () => {
  assert.equal(PHONE_CODE_COOLDOWN_MS, 60_000);
  assert.equal(phoneCooldownSeconds(70_000, 10_000), 60);
  assert.equal(phoneCooldownSeconds(70_000, 69_999), 1);
  assert.equal(phoneCooldownSeconds(70_000, 70_000), 0);
  assert.equal(phoneCooldownSeconds(70_000, 71_000), 0);
});

test('phone UI verifies against the locked challenge, requires signup consent and preserves email recovery', () => {
  const ui = source('../mobile/src/PhoneAuth.jsx');
  const account = source('../mobile/src/app/account.jsx');
  assert.match(ui, /creating && !accepted/);
  assert.match(ui, /Date\.now\(\) < cooldownUntil/);
  assert.match(ui, /setCooldownUntil\(askedAt \+ PHONE_CODE_COOLDOWN_MS\)/);
  assert.match(ui, /editable=\{!busy && !challengePhone\}/);
  assert.match(ui, /verifyPhoneCode\(\{ enabled, auth, challengePhone, token \}\)/);
  assert.match(ui, /at least 18 and legally able/);
  assert.match(account, /phoneAvailable && phoneMode && !changing/);
  assert.match(account, /Sign up with phone number/);
  assert.match(account, /Sign in with phone number/);
  assert.match(account, /Forgot password\?/);
  assert.match(account, /resetPasswordForEmail/);
  assert.match(account, /upsert\(\{ id: userId, name: displayName, city \}/);
  assert.doesNotMatch(account, /session\.user\.phone/);
  assert.doesNotMatch(ui, /console\.|\.from\(|\.rpc\(/);
});

test('phone auth requires a valid public CAPTCHA key and HTTPS origin', () => {
  for (const [key, url] of [[undefined, origin], ['<script>', origin], [siteKey, undefined],
    [siteKey, 'http://captcha.example.com'], [siteKey, 'https://127.0.0.1'],
    [siteKey, 'https://localhost'], [siteKey, origin + '/path'], [siteKey, 'https://a.example@evil.test'],
    [siteKey, 'https://a.example?x=1']]) {
    assert.equal(phoneAuthEnabled('true', testUrl, key, url), false);
  }
});

test('CAPTCHA and shared retry guard prevent unprotected and concurrent SMS requests', async () => {
  let calls = 0;
  const auth = { signInWithOtp: async () => { calls++; return { error: new Error('failure') }; } };
  const throttle = createPhoneRequestThrottle();
  const base = { enabled: true, auth, phone, intent: 'signIn', accepted: false, throttle };
  for (const captchaToken of ['', ' ', 'x'.repeat(4097), undefined]) {
    await assert.rejects(requestPhoneCodeActual({ ...base, captchaToken }), /Captcha/);
  }
  const attempts = await Promise.allSettled([1, 2].map(() =>
    requestPhoneCodeActual({ ...base, captchaToken: 'valid-test-token' })));
  assert.equal(calls, 1);
  assert.ok(attempts.every(a => a.status === 'rejected'));
  await assert.rejects(requestPhoneCodeActual({ ...base, captchaToken: 'new-token' }), /wait/);
});

test('retry guard expires entries and bounds retained phone identifiers', () => {
  const throttle = createPhoneRequestThrottle();
  for (let i = 0; i < 100; i++) assert.equal(throttle.reserve('+1' + i, 0), true);
  assert.equal(throttle.reserve('+1999', 1), false);
  assert.equal(throttle.reserve('+1999', PHONE_CODE_COOLDOWN_MS), true);
});

test('CAPTCHA bridge rejects malformed messages and untrusted navigation', async () => {
  const { parseCaptchaMessage, allowCaptchaNavigation, captchaDocument } = await import('../mobile/src/phoneCaptcha.js');
  assert.equal(parseCaptchaMessage(JSON.stringify({ type: 'verified', token: ' token ' })), 'token');
  for (const raw of ['bad json', '{}', 'null', '{"type":"reset"}',
    JSON.stringify({ type: 'verified', token: 'x'.repeat(4097) })]) assert.equal(parseCaptchaMessage(raw), '');
  assert.equal(allowCaptchaNavigation(origin + '/', origin, true), true);
  assert.equal(allowCaptchaNavigation('https://newassets.hcaptcha.com/a', origin, false), true);
  for (const url of ['https://hcaptcha.com.evil.test', 'http://hcaptcha.com', 'file:///tmp/x',
    'https://evil.test', 'https://user@hcaptcha.com']) {
    assert.equal(allowCaptchaNavigation(url, origin, false), false);
  }
  assert.equal(allowCaptchaNavigation('https://hcaptcha.com/', origin, true), false);
  assert.throws(() => captchaDocument('bad'));
  assert.match(captchaDocument(siteKey), /js.hcaptcha.com/);
});


test('SMS request fails closed on malformed or thrown Auth responses without leaking details', async () => {
  const base = { enabled: true, phone, intent: 'signIn', accepted: false };
  for (const response of [undefined, null, {}, { error: undefined }, { error: false }]) {
    await assert.rejects(requestPhoneCode({ ...base, auth: { signInWithOtp: async () => response } }),
      { message: 'Could not request code' });
  }
  await assert.rejects(requestPhoneCode({ ...base, auth: { signInWithOtp: async () => {
    throw new Error('private provider details: ' + phone);
  } } }), { message: 'Could not request code' });
});

test('SMS verification accepts only a complete session for the requested phone and matching Auth user', async () => {
  const user = { id: 'test-user', phone: phone.slice(1) };
  const session = { user, access_token: 'test-access', refresh_token: 'test-refresh' };
  const base = { enabled: true, challengePhone: phone, token: '012345' };
  for (const response of [
    undefined, null, {}, { data: { session, user } },
    { error: null, data: { session: {}, user } },
    { error: null, data: { session, user: null } },
    { error: null, data: { session: { ...session, access_token: '' }, user } },
    { error: null, data: { session: { ...session, refresh_token: '' }, user } },
    { error: null, data: { session, user: { ...user, id: 'different' } } },
    { error: null, data: { session, user: { ...user, phone: '16045550100' } } },
    { error: null, data: { session: { ...session, user: { ...user, phone: '16045550100' } }, user } },
    { error: null, data: { session: { ...session, user: { ...user, phone: undefined } }, user: { ...user, phone: undefined } } },
  ]) {
    await assert.rejects(verifyPhoneCode({ ...base, auth: { verifyOtp: async () => response } }),
      { message: 'Could not verify code' });
  }
  const internationalUser = { ...user, phone };
  await verifyPhoneCode({ ...base, auth: { verifyOtp: async () => ({
    error: null, data: { session: { ...session, user: internationalUser }, user: internationalUser },
  }) } });
  await assert.rejects(verifyPhoneCode({ ...base, auth: { verifyOtp: async () => {
    throw new Error('private phone and OTP details');
  } } }), { message: 'Could not verify code' });
});
