// Keep recovery responses neutral, including when the provider rate-limits.
export const RESET_REQUEST_NOTICE = 'If an account matches that email, you will receive a reset link. Wait a few minutes before requesting another.';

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
    return action === 'reset' ? RESET_REQUEST_NOTICE : 'Too many requests. Please wait a few minutes before trying again.';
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
