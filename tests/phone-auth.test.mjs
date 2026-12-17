import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  normalizePhoneNumber, validPhoneCode, phoneAuthEnabled, phoneCooldownSeconds,
  requestPhoneCode, verifyPhoneCode, PHONE_CODE_COOLDOWN_MS,
} from '../mobile/src/phoneAuth.js';

const testUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const phone = '+252610000000';
const source = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('phone auth is explicitly opt-in and locked to Banana-Test', () => {
  assert.equal(phoneAuthEnabled('true', testUrl), true);
  for (const flag of [undefined, 'false', 'TRUE', '1', '']) {
    assert.equal(phoneAuthEnabled(flag, testUrl), false);
  }
  for (const url of [undefined, '', 'https://production.example', testUrl + '/']) {
    assert.equal(phoneAuthEnabled('true', url), false);
  }
  assert.match(source('../mobile/app.config.js'), /EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' && \(!staging \|\| profile === 'production'\)/);
});

test('Expo config rejects production or incorrect backend phone auth flags', () => {
  const require = createRequire(import.meta.url);
  const configure = require('../mobile/app.config.js');
  const names = ['EXPO_PUBLIC_PHONE_AUTH_ENABLED', 'EXPO_PUBLIC_SUPABASE_URL',
    'EAS_BUILD_PROFILE', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
  const saved = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED = 'true';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://production.example';
    process.env.EAS_BUILD_PROFILE = 'preview';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_offline_validation';
    assert.throws(() => configure({ config: {} }), /only in Banana-Test/);
    process.env.EXPO_PUBLIC_SUPABASE_URL = testUrl;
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
  assert.deepEqual(sent, { phone, options: { shouldCreateUser: false, channel: 'sms' } });
});

test('phone signup sends the same age and policy self-attestation as email signup', async () => {
  let sent;
  const auth = { signInWithOtp: async value => { sent = value; return { error: null }; } };
  assert.equal(await requestPhoneCode({ enabled: true, auth, phone, intent: 'signUp', accepted: true }), phone);
  assert.equal(sent.phone, phone);
  assert.equal(sent.options.shouldCreateUser, true);
  assert.equal(sent.options.channel, 'sms');
  assert.equal(sent.options.data.terms_version_accepted, '2026-12-15');
  assert.equal(sent.options.data.privacy_notice_version_acknowledged, '2026-12-15');
  assert.ok(Number.isFinite(Date.parse(sent.options.data.minimum_age_confirmed_at)));
  assert.deepEqual(Object.keys(sent.options.data).sort(), [
    'minimum_age_confirmed_at', 'privacy_notice_version_acknowledged', 'terms_version_accepted',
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
  const auth = { verifyOtp: async value => { sent = value; return { data: { session: { user: { id: 'test-user' } } }, error: null }; } };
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
