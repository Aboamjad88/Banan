import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  canonicalUsername, validNewPassword, normalizeRecoveryCode, generateRecoveryCode,
  createUsernameRecoveryCandidate,
} from '../release/easy-access-auth-candidate/username-recovery.mjs';

const password = 'my unique banana password 47';
const replacement = 'a very different secure passphrase';
const client = 'fictional-trusted-client';
const signup = { username: 'Harun_Test', password, accepted: true, trustedClient: client };
const login = { username: 'harun_test', password, trustedClient: client };

// Test-only fixture; no real accounts, no Supabase, no endpoints, no tokens.
// A real adapter must prove the same atomic behavior against its provider.
async function fixture(overrides = {}) {
  const records = new Map();
  const calls = [];
  const hash = (secret, salt) => scryptSync(secret, salt, 32);
  function verifier(secret) {
    const salt = randomBytes(16);
    return { salt, hash: hash(secret, salt) };
  }
  const dummy = verifier('dummy verifier password');
  const identity = {
    async createAccount({ username, accountId, password, recoveryDigest, accepted }) {
      calls.push('register');
      if (!accepted || records.has(username)) return false;
      records.set(username, { accountId, recoveryDigest, credentials: verifier(password), sessions: 0 });
      return true;
    },
    async verifyPassword({ username, password }) {
      calls.push('signin');
      const row = records.get(username);
      const saved = row?.credentials || dummy;
      return timingSafeEqual(hash(password, saved.salt), saved.hash) && row ? row.accountId : null;
    },
    async lookupRecovery({ username }) {
      calls.push('lookup');
      const row = records.get(username);
      return row ? { accountId: row.accountId, digest: row.recoveryDigest } : null;
    },
    async resetAndRotate({ accountId, expectedDigest, newPassword, nextDigest }) {
      calls.push('reset');
      const row = [...records.values()].find(value => value.accountId === accountId);
      if (!row || row.recoveryDigest !== expectedDigest) return false;
      // Synchronous fixture models compare-and-swap; not a deployed adapter.
      const next = verifier(newPassword);
      row.credentials = next;
      row.recoveryDigest = nextDigest;
      row.sessions = 0;
      return true;
    },
  };
  const limiter = { async reserve({ scope, username, trustedClient }) {
    calls.push(['limit', scope, username, trustedClient]);
    return true;
  }};
  const args = { pepper: randomBytes(32), identity, limiter, isCompromised: async value => value === 'compromised password 123', ...overrides };
  return { candidate: await createUsernameRecoveryCandidate(args), records, calls, args };
}

test('canonical username is case-insensitive, private, non-phone and non-email', () => {
  assert.equal(canonicalUsername(' Harun_Test '), 'harun_test');
  for (const name of ['abc', 'a'.repeat(25), '123456', '+252610000000', 'test@example.com', 'foo bar', 'admIN', 'SUPPORT', 'bánana', 'Katana', null, {}]) {
    assert.equal(canonicalUsername(name), null);
  }
});

test('single-factor password rules accept passphrases, Unicode and spaces but reject short passwords', () => {
  for (const value of [password, replacement, 'a'.repeat(15), '🌟'.repeat(15), ' spaces are permitted ']) assert.equal(validNewPassword(value), true);
  for (const value of ['123456', '12345678', 'a'.repeat(14), 'a'.repeat(129), 'a'.repeat(15) + '\u0000', false, undefined]) assert.equal(validNewPassword(value), false);
});

test('recovery codes contain 128 random bits in grouped hexadecimal form', () => {
  const codes = new Set(Array.from({ length: 100 }, generateRecoveryCode));
  assert.equal(codes.size, 100);
  for (const code of codes) {
    assert.match(code, /^[0-9A-F]{4}(?:-[0-9A-F]{4}){7}$/);
    assert.equal(normalizeRecoveryCode(code.toLowerCase()), code.replaceAll('-', ''));
  }
  for (const value of ['123456', 'G'.repeat(32), 'A'.repeat(31), 'A'.repeat(32) + '\n', 'A'.repeat(32) + ' ', null]) assert.equal(normalizeRecoveryCode(value), null);
});

test('missing secret, rate limiter, compromised-password check or adapter fails closed', async () => {
  const { args } = await fixture();
  for (const change of [{ pepper: new Uint8Array(16) }, { limiter: null }, { identity: {} }, { isCompromised: null }]) {
    await assert.rejects(createUsernameRecoveryCandidate({ ...args, ...change }));
  }
});

test('no account created without explicit legal acceptance, valid username or secure password', async () => {
  const { candidate, records } = await fixture();
  for (const change of [{ accepted: false }, { accepted: 'true' }, { username: '+252610000000' }, { password: '123456' }, { password: 'compromised password 123' }, { trustedClient: '' }]) {
    assert.equal(await candidate.register({ ...signup, ...change }), null);
  }
  assert.equal(records.size, 0);
});

test('registration creates unique account with one-time recovery display and no plaintext credential stored', async () => {
  const { candidate, records } = await fixture();
  const result = await candidate.register(signup);
  assert.ok(result.accountId);
  assert.match(result.recoveryCode, /^[A-F0-9]{4}(?:-[A-F0-9]{4}){7}$/);
  const row = records.get('harun_test');
  assert.equal(row.accountId, result.accountId);
  assert.match(row.recoveryDigest, /^[a-f0-9]{64}$/);
  assert.notEqual(row.recoveryDigest, normalizeRecoveryCode(result.recoveryCode));
  assert.equal(JSON.stringify(row).includes(result.recoveryCode), false);
  assert.equal(JSON.stringify(row).includes(password), false);
  assert.equal(await candidate.register({ ...signup, username: 'HARUN_TEST' }), null);
  assert.equal(records.size, 1);
});

test('login verifies existing account only, with no email/SMS and no session minting', async () => {
  const { candidate, records } = await fixture();
  const created = await candidate.register(signup);
  assert.deepEqual(await candidate.signIn(login), { verifiedAccountId: created.accountId });
  assert.equal(await candidate.signIn({ ...login, username: 'unknown_user' }), null);
  assert.equal(await candidate.signIn({ ...login, password: 'wrong' }), null);
  assert.equal(records.size, 1);
});

test('recovery is bound to the original account, resets password, revokes sessions and rotates the code', async () => {
  const { candidate, records } = await fixture();
  const first = await candidate.register(signup);
  const second = await candidate.register({ ...signup, username: 'another_user' });
  records.get('harun_test').sessions = 3;
  const reset = { username: 'harun_test', recoveryCode: first.recoveryCode, newPassword: replacement, trustedClient: client };
  assert.equal(await candidate.recover({ ...reset, username: 'another_user' }), null);
  assert.equal(await candidate.recover({ ...reset, username: 'unknown_user' }), null);
  const done = await candidate.recover(reset);
  assert.equal(done.accountId, first.accountId);
  assert.notEqual(done.recoveryCode, first.recoveryCode);
  assert.equal(records.get('harun_test').sessions, 0);
  assert.equal(await candidate.signIn(login), null);
  assert.deepEqual(await candidate.signIn({ ...login, password: replacement }), { verifiedAccountId: first.accountId });
  assert.deepEqual(await candidate.signIn({ ...login, username: 'another_user' }), { verifiedAccountId: second.accountId });
  assert.equal(await candidate.recover(reset), null);
  const again = await candidate.recover({ ...reset, recoveryCode: done.recoveryCode, newPassword: password });
  assert.equal(again.accountId, first.accountId);
});

test('two concurrent resets using one credential can succeed at most once', async () => {
  const { candidate } = await fixture();
  const created = await candidate.register(signup);
  const reset = { username: 'harun_test', recoveryCode: created.recoveryCode, newPassword: replacement, trustedClient: client };
  const outcomes = await Promise.all([candidate.recover(reset), candidate.recover(reset)]);
  assert.equal(outcomes.filter(Boolean).length, 1);
  assert.equal(outcomes.find(Boolean).accountId, created.accountId);
});

test('rate-limit denial or failure prevents any identity action', async () => {
  for (const reserve of [async () => false, async () => { throw Error('private error'); }]) {
    const { candidate, records, calls } = await fixture({ limiter: { reserve } });
    assert.equal(await candidate.register(signup), null);
    assert.equal(await candidate.signIn(login), null);
    assert.equal(await candidate.recover({ username: login.username, recoveryCode: generateRecoveryCode(), newPassword: replacement, trustedClient: client }), null);
    assert.equal(records.size, 0);
    assert.deepEqual(calls, []);
  }
});

test('adapter failure is generic and cannot falsely report successful recovery', async () => {
  const f = await fixture();
  const created = await f.candidate.register(signup);
  const original = f.records.get('harun_test').recoveryDigest;
  f.args.identity.resetAndRotate = async () => { throw Error('internal provider failure'); };
  assert.equal(await f.candidate.recover({ username: login.username, recoveryCode: created.recoveryCode, newPassword: replacement, trustedClient: client }), null);
  assert.equal(f.records.get('harun_test').recoveryDigest, original);
  assert.deepEqual(await f.candidate.signIn(login), { verifiedAccountId: created.accountId });
});

test('unknown or malformed provider identity cannot be treated as a verified account', async () => {
  const f = await fixture();
  f.args.identity.verifyPassword = async () => 'not-a-uuid';
  assert.equal(await f.candidate.signIn(login), null);
  f.args.identity.verifyPassword = async () => '11111111-1111-4111-8111-111111111111\n';
  assert.equal(await f.candidate.signIn(login), null);
  f.args.identity.lookupRecovery = async () => ({accountId: '00000000-0000-4000-8000-000000000000', digest: 'a'.repeat(64)});
  assert.equal(await f.candidate.recover({username: login.username, recoveryCode: generateRecoveryCode(), newPassword: replacement, trustedClient: client}), null);
  assert.equal(f.calls.includes('reset'), false);
});

test('blocklist unavailability or malformed response rejects new credentials', async () => {
  for (const isCompromised of [async () => null, async () => { throw Error('offline'); }]) {
    const { candidate, records } = await fixture({ isCompromised });
    assert.equal(await candidate.register(signup), null);
    assert.equal(records.size, 0);
  }
});

test('a stored recovery digest copied between accounts cannot authorize another account', async () => {
  const { candidate, records } = await fixture();
  const first = await candidate.register(signup);
  await candidate.register({ ...signup, username: 'other_user' });
  records.get('other_user').recoveryDigest = records.get('harun_test').recoveryDigest;
  assert.equal(await candidate.recover({username: 'other_user', recoveryCode: first.recoveryCode, newPassword: replacement, trustedClient: client}), null);
});
