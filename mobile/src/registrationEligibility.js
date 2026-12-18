export const TERMS_VERSION = '2026-12-15';
export const PRIVACY_NOTICE_VERSION = '2026-12-15';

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
