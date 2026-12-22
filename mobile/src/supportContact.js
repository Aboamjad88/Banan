// Static support destination. No user/session/listing values are accepted.
export const SUPPORT_EMAIL = 'bananamarketplace015@gmail.com';
export const SUPPORT_MAILTO = 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('Banana Marketplace support');

/**
 * Opens the system email composer only after the user chooses to contact support.
 * Does not send anything, add an account identifier or expose error details.
 * @param {(url: string) => Promise<unknown>} openURL
 * @returns {Promise<boolean>}
 */
export async function openSupportComposer(openURL) {
  try {
    await openURL(SUPPORT_MAILTO);
    return true;
  } catch {
    return false;
  }
}
