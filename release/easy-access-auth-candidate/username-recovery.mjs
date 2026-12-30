// REVIEW CANDIDATE ONLY — this module has no endpoint, no Supabase session
// issuer, and no production adapter. The provider/store requirements below
// must be proven against a supported identity provider before activation.
const encoder = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isAccountId = value => typeof value === 'string' && value.length === 36 && UUID.test(value);
const reserved = new Set(['admin', 'administrator', 'moderator', 'support', 'banana', 'bananamarketplace', 'system']);

export function canonicalUsername(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const trimmed = value.trim();
  if (!/^[A-Za-z][A-Za-z0-9_]{3,23}$/.test(trimmed)) return null;
  const name = trimmed.toLowerCase();
  return !reserved.has(name) ? name : null;
}

// NIST SP 800-63B-4 recommends 15 characters for a password used alone.
// No composition rules; preserve spaces and Unicode; the provider must also
// enforce a compromised/common-password blocklist and its own rate limits.
export function validNewPassword(value) {
  if (typeof value !== 'string' || value.length > 256 || /[\u0000-\u001f\u007f]/u.test(value)) return false;
  const length = Array.from(value).length;
  return length >= 15 && length <= 128 && encoder.encode(value).length <= 512;
}

export function normalizeRecoveryCode(value) {
  if (typeof value !== 'string' || value.length > 39) return null;
  if (![32, 39].includes(value.length) || !/^(?:[a-fA-F0-9]{32}|[a-fA-F0-9]{4}(?:-[a-fA-F0-9]{4}){7})$/.test(value)) return null;
  return value.replaceAll('-', '').toUpperCase();
}

export function generateRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{4}/g).join('-');
}

async function importPepper(pepper) {
  if (!(pepper instanceof Uint8Array) || pepper.byteLength !== 32) throw new Error('Server recovery key unavailable');
  return crypto.subtle.importKey('raw', pepper.slice(), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function proofMessage(accountId, code) {
  if (!isAccountId(accountId)) throw new Error('Invalid identity');
  const canonical = normalizeRecoveryCode(code);
  if (!canonical) throw new Error('Invalid recovery credential');
  // Bind proof to an immutable account ID, never a phone number or public name.
  return encoder.encode('banana-recovery-v1:' + accountId + ':' + canonical);
}

function encodeHex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

function decodeHex(value) {
  if (typeof value !== 'string' || value.length !== 64 || !/^[a-f0-9]{64}$/.test(value)) return null;
  return Uint8Array.from(value.match(/../g), byte => Number.parseInt(byte, 16));
}

/**
 * Provider integration contract:
 * - createAccount is atomic and enforces uniqueness, eligibility, password
 *   policy, and exactly the supplied immutable UUID; no fake contact identity.
 * - verifyPassword uses the provider's real password verifier (never returns
 *   a session to this review module). No automatic account creation.
 * - lookupRecovery is private and returns only {accountId, digest}.
 * - resetAndRotate atomically checks expectedDigest, sets password & next
 *   digest, and revokes earlier sessions, or fails without partial writes.
 * - reserve is durable, atomic, per-account/per-trusted-client and globally
 *   bounded; it must fail closed. trustedClient is furnished by trusted
 *   server infrastructure, not a request-provided string or header.
 * - isCompromised is a server/provider-side blocklist; failure rejects.
 * No user-supplied metadata or returned candidate account ID is authority for
 * Supabase access. Neither this module nor a test adapter may mint sessions.
 */
export async function createUsernameRecoveryCandidate({ pepper, identity, limiter, isCompromised }) {
  const methods = ['createAccount', 'verifyPassword', 'lookupRecovery', 'resetAndRotate'];
  if (!identity || !methods.every(method => typeof identity[method] === 'function') ||
      typeof limiter?.reserve !== 'function' || typeof isCompromised !== 'function') {
    throw new Error('Candidate dependencies unavailable');
  }
  const key = await importPepper(pepper);
  const dummyId = '00000000-0000-4000-8000-000000000000';
  const dummyDigest = new Uint8Array(32);

  const digest = async (accountId, code) =>
    encodeHex(await crypto.subtle.sign('HMAC', key, proofMessage(accountId, code)));

  const reserve = async (scope, username, trustedClient) => {
    if (typeof trustedClient !== 'string' || !trustedClient || trustedClient.length > 128) return false;
    return (await limiter.reserve({ scope, username, trustedClient })) === true;
  };

  const allowedPassword = async password =>
    validNewPassword(password) && (await isCompromised(password)) === false;

  return Object.freeze({
    // Reject generic failures without exposing backend details or credentials.
    async register({ username, password, accepted, trustedClient }) {
      try {
        const name = canonicalUsername(username);
        if (!name || accepted !== true || !(await reserve('register', name, trustedClient)) ||
            !(await allowedPassword(password))) return null;
        const accountId = crypto.randomUUID();
        const recoveryCode = generateRecoveryCode();
        const recoveryDigest = await digest(accountId, recoveryCode);
        const created = await identity.createAccount({ username: name, accountId, password, recoveryDigest, accepted: true });
        if (created !== true) return null;
        // Show once only to the initiating person. Do not log or persist it.
        return { accountId, recoveryCode };
      } catch { return null; }
    },

    async signIn({ username, password, trustedClient }) {
      try {
        const name = canonicalUsername(username);
        // Do not impose a new-password policy during sign-in. Bound input.
        if (!name || typeof password !== 'string' || !password || password.length > 256 ||
            !(await reserve('signin', name, trustedClient))) return null;
        const result = await identity.verifyPassword({ username: name, password });
        return isAccountId(result) ? { verifiedAccountId: result } : null;
      } catch { return null; }
    },

    async recover({ username, recoveryCode, newPassword, trustedClient }) {
      try {
        const name = canonicalUsername(username);
        const code = normalizeRecoveryCode(recoveryCode);
        if (!name || !code || !(await reserve('recover', name, trustedClient)) ||
            !(await allowedPassword(newPassword))) return null;
        const record = await identity.lookupRecovery({ username: name });
        const accountId = isAccountId(record?.accountId) ? record.accountId : dummyId;
        const stored = decodeHex(record?.digest);
        const valid = await crypto.subtle.verify('HMAC', key, stored || dummyDigest, proofMessage(accountId, code));
        if (!record || !stored || accountId === dummyId || !valid) return null;
        const nextCode = generateRecoveryCode();
        const nextDigest = await digest(accountId, nextCode);
        // Compare-and-swap must be held by the durable adapter. The module
        // never authorizes against a stale proof or reports partial success.
        const reset = await identity.resetAndRotate({
          accountId, expectedDigest: record.digest, newPassword, nextDigest,
        });
        if (reset !== true) return null;
        return { accountId, recoveryCode: nextCode };
      } catch { return null; }
    },
  });
}
