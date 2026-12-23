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
  return 'Could not complete that request. Check your details and connection.';
}
