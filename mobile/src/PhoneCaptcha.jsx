import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import captchaConfig from '../config/phone-captcha-config.cjs';
import { captchaDocument, parseCaptchaMessage, allowCaptchaNavigation } from './phoneCaptcha';

/** @param {{siteKey: string, origin: string, onToken: (token: string) => void}} props */
export function PhoneCaptcha({ siteKey, origin, onToken }) {
  const source = useMemo(() => captchaConfig.validPhoneCaptchaConfig(siteKey, origin)
    ? { html: captchaDocument(siteKey), baseUrl: origin } : null, [siteKey, origin]);
  if (!source) return null;
  return <View style={styles.frame}>
    <WebView source={source} originWhitelist={['*']} javaScriptEnabled
      mixedContentMode="never" allowFileAccess={false} allowUniversalAccessFromFileURLs={false}
      javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request => allowCaptchaNavigation(request.url, origin, request.isTopFrame)}
      onMessage={event => onToken(parseCaptchaMessage(event.nativeEvent.data))}
      onError={() => onToken('')} />
  </View>;
}

const styles = StyleSheet.create({ frame: { height: 100, backgroundColor: 'white' } });
