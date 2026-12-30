// Offline review candidate only. Not imported by mobile, deployed, or wired to
// any real Auth client. Never enable phone auth until the server gates in
// docs/easy-access-phone-password-gate.md are independently verified.
import { normalizePhoneNumber, validPhoneCode, createPhoneRequestThrottle } from '../../mobile/src/phoneAuth.js';
import { registrationAcceptance } from '../../mobile/src/registrationEligibility.js';

export const PHONE_PASSWORD_MIN = 15;
const genericFailure = () => new Error('Could not complete phone account request');
const canonicalProviderPhone = raw => typeof raw === 'string'
  ? normalizePhoneNumber(raw.startsWith('+') ? raw : '+' + raw) : null;

function checkedPhone(enabled, phone, captchaToken) {
  const canonical = typeof phone === 'string' && normalizePhoneNumber(phone);
  if (enabled !== true || !canonical || typeof captchaToken !== 'string' ||
      !captchaToken.trim() || captchaToken.length > 4096) throw genericFailure();
  return canonical;
}

function validNewPassword(password) {
  return typeof password === 'string' && [...password].length >= PHONE_PASSWORD_MIN &&
    new TextEncoder().encode(password).length <= 72 && !/^\s+$/u.test(password);
}

function verifiedResult(data, phone, expectedId) {
  const user = data?.user;
  const sessionUser = data?.session?.user;
  if (!user?.id || user.id !== sessionUser?.id || (expectedId && user.id !== expectedId) ||
      canonicalProviderPhone(user.phone) !== phone ||
      canonicalProviderPhone(sessionUser.phone) !== phone ||
      typeof user.phone_confirmed_at !== 'string' || !Number.isFinite(Date.parse(user.phone_confirmed_at)) ||
      typeof sessionUser.phone_confirmed_at !== 'string' || !Number.isFinite(Date.parse(sessionUser.phone_confirmed_at))) {
    throw genericFailure();
  }
  return { userId: user.id };
}

// Use a transient, non-persisting test auth client. Real session installation
// must be designed after direct API and account-recovery acceptance tests.
export function createPhonePasswordCandidate({ auth, enabled = false, throttle = createPhoneRequestThrottle() }) {
  async function failClosed() {
    try { await auth.signOut({ scope: 'local' }); } catch { /* remain failed */ }
    throw genericFailure();
  }
  return {
    async signUp({ phone, password, accepted, captchaToken }) {
      const canonical = checkedPhone(enabled, phone, captchaToken);
      const acceptance = registrationAcceptance(accepted);
      if (!validNewPassword(password) || !acceptance ||
          !throttle.reserve(canonical, Date.now())) throw genericFailure();
      let response;
      try {
        response = await auth.signUp({
          phone: canonical, password,
          options: { channel: 'sms', captchaToken: captchaToken.trim(), data: acceptance },
        });
      } catch { throw genericFailure(); }
      if (response?.data?.session) return failClosed(); // auto-confirmation is forbidden
      if (response?.error || !response?.data?.user?.id ||
          canonicalProviderPhone(response.data.user.phone) !== canonical ||
          response.data.user.phone_confirmed_at) throw genericFailure();
      return Object.freeze({ phone: canonical, userId: response.data.user.id });
    },
    async confirmSignUp({ challenge, code }) {
      if (enabled !== true || !challenge?.userId || typeof challenge.phone !== 'string' ||
          normalizePhoneNumber(challenge.phone) !== challenge.phone ||
          typeof code !== 'string' || !validPhoneCode(code)) throw genericFailure();
      let response;
      try {
        response = await auth.verifyOtp({ phone: challenge.phone, token: code.trim(), type: 'sms' });
      } catch { throw genericFailure(); }
      try {
        if (response?.error) throw genericFailure();
        return verifiedResult(response?.data, challenge.phone, challenge.userId);
      } catch { return failClosed(); }
    },
    async signIn({ phone, password, captchaToken }) {
      const canonical = checkedPhone(enabled, phone, captchaToken);
      // Login must preserve existing credentials verbatim and never send an OTP.
      if (typeof password !== 'string' || !password || password.length > 1024) throw genericFailure();
      let response;
      try {
        response = await auth.signInWithPassword({
          phone: canonical, password, options: { captchaToken: captchaToken.trim() },
        });
      } catch { throw genericFailure(); }
      try {
        if (response?.error) throw genericFailure();
        return verifiedResult(response?.data, canonical);
      } catch { return failClosed(); }
    },
  };
}

// Policy predicate for a future signed, server-side SMS hook. This is NOT a
// hook or a rate limiter: inputs must come from verified webhook context and
// private atomic database authorization, never client metadata. Initial
// enrolment only. A confirmed account must not receive a passwordless login
// code merely because someone now controls the number.
export function maySendInitialPhoneCode({ verifiedHook = false, account, reservation, now }) {
  if (verifiedHook !== true || !account || !reservation ||
      account.phoneConfirmed !== false || reservation.purpose !== 'initial_signup' ||
      reservation.state !== 'reserved' || reservation.accountId !== account.id ||
      typeof account.phone !== 'string' || normalizePhoneNumber(account.phone) !== account.phone ||
      reservation.phone !== account.phone || !Number.isFinite(now) ||
      !Number.isFinite(reservation.expiresAt) || reservation.expiresAt <= now ||
      reservation.budgetApproved !== true || reservation.rateLimitApproved !== true) return false;
  return typeof account.id === 'string' && account.id.length > 0;
}
