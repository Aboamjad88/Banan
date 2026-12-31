// Keep recovery responses neutral, including when the provider rate-limits.
export const EMAIL_RETRY_SECONDS = 60;
export const CONFIRMATION_REQUEST_NOTICE = 'If confirmation is needed, check your email and spam folder on this device. Use the newest link, then sign in.';
export const EMAIL_LINK_NOTICE = 'This email link could not be used. Request a new link and open it on this device.';
export const PASSWORD_HINT = 'Use at least 12 characters. Maximum 72 bytes (72 plain English characters).';
export const RESET_REQUEST_NOTICE = 'If an account matches that email, you will receive a reset link. Wait a few minutes before requesting another.';

/** @param {string} value */
export function passwordByteLength(value) {
  let bytes = 0;
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
  }
  return bytes;
}

/** @param {string} email */
export function validAccountEmail(email) {
  const value = email.trim();
  return value.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u.test(value);
}

/** @param {string} action @param {string} email @param {string} password */
export function validateAccountInput(action, email, password) {
  if (['signUp', 'signIn', 'reset', 'resend'].includes(action) && !validAccountEmail(email)) {
    return 'Enter a valid email.';
  }
  // Existing accounts may have older passwords. Do not apply new-password
  // rules to sign-in; the server remains authoritative.
  if (action === 'signUp' || action === 'changePassword') {
    if ([...password].length < 12) return 'Use at least 12 characters for your password.';
    if (passwordByteLength(password) > 72) return 'Your password is too long. Use fewer characters.';
  }
  return '';
}

/** @param {number} retryAt @param {number} now */
export function emailRetrySeconds(retryAt, now) {
  return Math.max(0, Math.ceil((retryAt - now) / 1000));
}

// The installed Supabase SDK stores simultaneous PKCE attempts in separate
// slots. Supplying the callback flow ID selects only that specific verifier.
// An absent flow ID may be a legitimate older link; an invalid ID must fail
// closed rather than borrow the latest request's verifier.
/** @param {unknown} flowId @returns {{flowId: string}|undefined|null} */
export function emailLinkFlowOptions(flowId) {
  if (flowId === undefined) return undefined;
  if (typeof flowId !== 'string' || !/^[a-f0-9]{32}$/.test(flowId)) return null;
  return {flowId};
}

/** @param {unknown} error */
export function isAccountRateLimited(error) {
  if (!error || typeof error !== 'object') return false;
  const detail = /** @type {{status?: number, code?: string}} */ (error);
  return detail.status === 429 ||
    detail.code === 'over_email_send_rate_limit' ||
    detail.code === 'over_request_rate_limit';
}

/** @param {string} action @param {unknown} error */
export function accountAuthFailureMessage(action, error) {
  if (isAccountRateLimited(error)) {
    return action === 'reset' ? RESET_REQUEST_NOTICE : action === 'resend' ? CONFIRMATION_REQUEST_NOTICE : 'Too many requests. Please wait a few minutes before trying again.';
  }
  // Resend keeps the same reply regardless of whether the address exists.
  if (action === 'resend') return CONFIRMATION_REQUEST_NOTICE;
  if (action === 'signIn' && error && typeof error === 'object') {
    const detail = /** @type {{code?: string}} */ (error);
    if (detail.code === 'invalid_credentials' || detail.code === 'email_not_confirmed') {
      return 'Could not sign in. Check your email and password, confirm your email, or reset your password.';
    }
  }
  // Only report password rules for creation or a signed-in recovery update.
  // Never echo arbitrary provider messages or reveal account existence during login/reset.
  if ((action === 'signUp' || action === 'changePassword') && error && typeof error === 'object') {
    const detail = /** @type {{code?: string, name?: string, message?: string}} */ (error);
    if (detail.code === 'weak_password' || detail.name === 'AuthWeakPasswordError') {
      const match = typeof detail.message === 'string' ? /^Password should be at least ([1-9][0-9]{0,2}) characters\.?$/.exec(detail.message) : null;
      if (match && Number(match[1]) <= 128) return 'Use at least ' + match[1] + ' characters for your password.';
      return 'Choose a stronger password. Try a longer passphrase.';
    }
  }
  return 'Could not complete that request. Check your details and connection.';
}
