import captchaConfig from '../config/phone-captcha-config.cjs';
import { registrationAcceptance } from './registrationEligibility.js';

const TEST_URL = 'https://cfusfmmlvifkfjymhexo.supabase.co';
export const PHONE_CODE_COOLDOWN_MS = 60_000;

/**
 * Client-side rollout gate only. Server-side phone auth, CAPTCHA, rate limits
 * and SMS provider settings must be separately verified before activation.
 * @param {string|undefined} flag
 * @param {string|undefined} url
 * @param {string|undefined} siteKey
 * @param {string|undefined} origin
 */
export function phoneAuthEnabled(flag, url, siteKey, origin) {
  return flag === 'true' && url === TEST_URL && captchaConfig.validPhoneCaptchaConfig(siteKey, origin);
}

/** A short-lived in-memory retry guard. Server-side limits remain mandatory. */
export function createPhoneRequestThrottle() {
  /** @type {Map<string, number>} */
  const deadlines = new Map();
  return {
    /** @param {string} phone @param {number} now */
    reserve(phone, now) {
      for (const [key, until] of deadlines) if (until <= now) deadlines.delete(key);
      if (deadlines.has(phone) || deadlines.size >= 100) return false;
      deadlines.set(phone, now + PHONE_CODE_COOLDOWN_MS);
      return true;
    },
  };
}

const phoneRequestThrottle = createPhoneRequestThrottle();

/** @param {string} raw */
export function normalizePhoneNumber(raw) {
  const trimmed = raw.trim();
  if (!/^\+[\d ()-]+$/.test(trimmed)) return null;
  const canonical = trimmed.replace(/[ ()-]/g, '');
  return /^\+[1-9]\d{7,14}$/.test(canonical) ? canonical : null;
}

/** @param {string} raw */
export function validPhoneCode(raw) {
  return /^[0-9]{6}$/.test(raw.trim());
}

/** @param {number} until @param {number} now */
export function phoneCooldownSeconds(until, now) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/** @typedef {'signIn'|'signUp'} PhoneIntent */
/** @typedef {import('@supabase/supabase-js').SupabaseClient['auth']} AuthClient */

/**
 * Passwordless SMS requests must explicitly select whether to create an account.
 * Signup shares the email flow's attestation, but marketplace privileges still
 * require the existing server-side, identity-bound rules/eligibility RPCs.
 * @param {{enabled: boolean, auth: Pick<AuthClient, 'signInWithOtp'>, phone: string, intent: PhoneIntent, accepted: boolean, captchaToken: string, throttle?: ReturnType<typeof createPhoneRequestThrottle>}} params
 */
export async function requestPhoneCode({ enabled, auth, phone, intent, accepted, captchaToken, throttle = phoneRequestThrottle }) {
  if (!enabled) throw new Error('Phone sign-in is not enabled');
  const canonical = normalizePhoneNumber(phone);
  if (!canonical || (intent !== 'signIn' && intent !== 'signUp')) throw new Error('Invalid phone request');
  const creating = intent === 'signUp';
  const acceptance = creating ? registrationAcceptance(accepted) : null;
  if (creating && !acceptance) throw new Error('Current eligibility acceptance required');
  if (typeof captchaToken !== 'string' || !captchaToken.trim() || captchaToken.length > 4096) {
    throw new Error('Captcha verification required');
  }
  if (!throttle.reserve(canonical, Date.now())) throw new Error('Please wait before requesting another code');
  try {
    const response = await auth.signInWithOtp({
      phone: canonical,
      options: {
        shouldCreateUser: creating,
        channel: 'sms',
        captchaToken: captchaToken.trim(),
        ...(acceptance ? { data: acceptance } : {}),
      },
    });
    // Only an explicit successful Auth response may advance the SMS flow.
    if (response?.error !== null) throw new Error();
  } catch {
    // Transport errors can contain provider details or the phone identifier.
    throw new Error('Could not request code');
  }
  return canonical;
}

/**
 * Bind verification to the exact phone number for which a code was requested.
 * Never persist or log OTPs or add phone numbers to public profile records.
 * @param {{enabled: boolean, auth: Pick<AuthClient,'verifyOtp'>, challengePhone: string, token: string}} params
 */
export async function verifyPhoneCode({ enabled, auth, challengePhone, token }) {
  if (!enabled || !challengePhone || normalizePhoneNumber(challengePhone) !== challengePhone ||
      !validPhoneCode(token)) throw new Error('Invalid verification request');
  try {
    const response = await auth.verifyOtp({
      phone: challengePhone,
      token: token.trim(),
      type: 'sms',
    });
    const session = response?.data?.session;
    const user = response?.data?.user;
    if (response?.error !== null || !session || !user ||
        typeof session.access_token !== 'string' || !session.access_token.trim() ||
        typeof session.refresh_token !== 'string' || !session.refresh_token.trim() ||
        typeof user.id !== 'string' || !user.id || session.user?.id !== user.id ||
        ![challengePhone, challengePhone.slice(1)].includes(user.phone ?? '') ||
        session.user?.phone !== user.phone) throw new Error();
  } catch {
    // Never return raw provider/transport errors containing OTP or phone details.
    throw new Error('Could not verify code');
  }
}

