import { policyVersionForUrl } from './productionPolicy.js';

// Keep the existing isolated Banana-Test backend on its original version.
// Production is paired with the reviewed version-migration candidate; never deploy separately.
export const TERMS_VERSION = policyVersionForUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
export const PRIVACY_NOTICE_VERSION = TERMS_VERSION;

/** @param {boolean} accepted @param {Date} [acceptedAt] */
export function registrationAcceptance(accepted, acceptedAt = new Date()) {
  if (accepted !== true) return null;
  const timestamp = acceptedAt.toISOString();
  return {
    minimum_age_confirmed_at: timestamp,
    minimum_age_confirmed: true,
    legal_capacity_confirmed: true,
    terms_version_accepted: TERMS_VERSION,
    privacy_notice_version_acknowledged: PRIVACY_NOTICE_VERSION,
  };
}
