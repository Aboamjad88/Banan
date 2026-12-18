/** @param {string|undefined} siteKey @param {string|undefined} origin */
function validPhoneCaptchaConfig(siteKey, origin) {
  if (!siteKey || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(siteKey) ||
      !origin || !/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(origin)) return false;
  try {
    const url = new URL(origin);
    return url.hostname.includes('.') && !url.hostname.endsWith('.localhost') &&
      url.hostname.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) &&
      !/^[0-9.]+$/.test(url.hostname) && url.origin === origin;
  } catch {
    return false;
  }
}

module.exports = { validPhoneCaptchaConfig };
