import captchaConfig from '../config/phone-captcha-config.cjs';

/** Only the public site key is embedded. Supabase verifies every returned token. */
/** @param {string} siteKey */
export function captchaDocument(siteKey) {
  if (!captchaConfig.validPhoneCaptchaConfig(siteKey, 'https://example.com')) throw new Error('Invalid CAPTCHA key');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://hcaptcha.com https://*.hcaptcha.com; style-src 'unsafe-inline' https://hcaptcha.com https://*.hcaptcha.com; frame-src https://hcaptcha.com https://*.hcaptcha.com; connect-src https://hcaptcha.com https://*.hcaptcha.com; img-src data: https://hcaptcha.com https://*.hcaptcha.com; worker-src blob:">
  <style>body{margin:0;display:flex;justify-content:center;background:white}</style></head><body>
  <div id="challenge"></div><script>
  function notify(type, token) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:type, token:token || ''}));
  }
  function ready() {
    hcaptcha.render('challenge', {sitekey:'${siteKey}',
      callback:function(token){notify('verified', token);},
      'expired-callback':function(){notify('reset');},
      'error-callback':function(){notify('reset');}
    });
  }
  </script><script src="https://js.hcaptcha.com/1/api.js?onload=ready&render=explicit" async defer
  onerror="notify('reset')"></script></body></html>`;
}

/** @param {string} raw */
export function parseCaptchaMessage(raw) {
  if (typeof raw !== 'string' || raw.length > 5000) return '';
  try {
    const message = JSON.parse(raw);
    return message.type === 'verified' && typeof message.token === 'string' &&
      message.token.trim() && message.token.length <= 4096 ? message.token.trim() : '';
  } catch {
    return '';
  }
}

/** @param {string} url @param {string} origin @param {boolean|undefined} isTopFrame */
export function allowCaptchaNavigation(url, origin, isTopFrame) {
  if (url === 'about:blank' || url === origin || url === origin + '/') return true;
  if (isTopFrame !== false) return false;
  try {
    const target = new URL(url);
    return target.protocol === 'https:' && !target.username && !target.password &&
      (target.hostname === 'hcaptcha.com' || target.hostname.endsWith('.hcaptcha.com'));
  } catch {
    return false;
  }
}
