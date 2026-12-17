import { registrationAcceptance } from './registrationEligibility.js';

const TEST_URL = 'https://cfusfmmlvifkfjymhexo.supabase.co';
export const PHONE_CODE_COOLDOWN_MS = 60_000;

/**
 * Client-side rollout gate only. Server-side phone auth, CAPTCHA, rate limits
 * and SMS provider settings must be separately verified before activation.
 * @param {string|undefined} flag
 * @param {string|undefined} url
 */
export function phoneAuthEnabled(flag, url) {
  return flag === 'true' && url === TEST_URL;
}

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
 * @param {{enabled: boolean, auth: Pick<AuthClient, 'signInWithOtp'>, phone: string, intent: PhoneIntent, accepted: boolean}} params
 */
export async function requestPhoneCode({ enabled, auth, phone, intent, accepted }) {
  if (!enabled) throw new Error('Phone sign-in is not enabled');
  const canonical = normalizePhoneNumber(phone);
  if (!canonical || (intent !== 'signIn' && intent !== 'signUp')) throw new Error('Invalid phone request');
  const creating = intent === 'signUp';
  const acceptance = creating ? registrationAcceptance(accepted) : null;
  if (creating && !acceptance) throw new Error('Current eligibility acceptance required');
  const { error } = await auth.signInWithOtp({
    phone: canonical,
    options: {
      shouldCreateUser: creating,
      channel: 'sms',
      ...(acceptance ? { data: acceptance } : {}),
    },
  });
  if (error) throw new Error('Could not request code');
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
  const { data, error } = await auth.verifyOtp({
    phone: challengePhone,
    token: token.trim(),
    type: 'sms',
  });
  if (error || !data.session) throw new Error('Could not verify code');
}
