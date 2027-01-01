// The build client receives the URL before the remote worker sets EAS_BUILD_PROFILE.
const iosPrivacyManifest = require('./config/ios-privacy-manifest.json');
const { authorizePlayInternal } = require('./config/play-internal-authorization.cjs');
const { authorizePlayClosed } = require('./config/play-closed-authorization.cjs');
const { validPhoneCaptchaConfig } = require('./config/phone-captcha-config.cjs');
const { productionRequested } = require('./config/ios-production-authorization.cjs');
const testUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';

module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE;
  const playClosed = profile === 'play-closed' || process.env.BANANA_PLAY_CLOSED_TARGET === 'true';
  const pushEnabled = process.env.EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS === 'true';
  if (pushEnabled && (process.env.EXPO_PUBLIC_SUPABASE_URL !== testUrl ||
      process.env.EXPO_PUBLIC_BANANA_GROWTH_METRICS !== 'true' ||
      !(profile === 'ios-testflight' || (!profile && process.env.BANANA_TESTFLIGHT_TARGET === 'true' && !process.env.EAS_BUILD)) ||
      (process.env.EAS_BUILD_PLATFORM && process.env.EAS_BUILD_PLATFORM !== 'ios'))) {
    throw new Error('Push notifications require private iOS Banana-Test with growth metrics');
  }
  if (process.env.EXPO_PUBLIC_BANANA_GROWTH_METRICS === 'true' &&
      (process.env.EXPO_PUBLIC_SUPABASE_URL !== testUrl || profile === 'production')) {
    throw new Error('Growth metrics require Banana-Test');
  }
  // Never allow this provisional manifest to sign/upload an app. This is an
  // offline-only generated-project check using an unroutable backend.
  if (process.env.BANANA_IOS_PRODUCTION_PREFLIGHT === 'true') {
    if (profile !== 'production' || process.env.CI !== '1' ||
        process.env.EXPO_OFFLINE !== '1' || process.env.EAS_BUILD ||
        process.env.EAS_BUILD_PLATFORM || process.env.BANANA_PRODUCTION_TARGET === 'true' ||
        process.env.BANANA_TESTFLIGHT_TARGET === 'true' ||
        process.env.BANANA_PLAY_INTERNAL_TARGET === 'true' || playClosed ||
        process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' ||
        process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED === 'true' ||
        process.env.EXPO_PUBLIC_SUPABASE_URL !== 'https://banana-offline-production.invalid' ||
        process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY !== 'sb_publishable_offline_validation' ||
        config.ios?.bundleIdentifier !== 'com.bananamarketplace.app' ||
        config.scheme !== 'bananamarket') {
      throw new Error('Production preflight requires offline CI, production identity and dummy credentials');
    }
    // Offline dummy preflight uses the same reviewed production declaration;
    // it is never a signed distribution artifact.
    const productionPrivacyDraft = require('./config/ios-privacy-manifest-production-candidate.json');
    return { ...config, ios: { ...config.ios, privacyManifests: structuredClone(productionPrivacyDraft) } };
  }
  const staging = process.env.EXPO_PUBLIC_SUPABASE_URL === testUrl;
  const testflight = profile === 'ios-testflight' || process.env.BANANA_TESTFLIGHT_TARGET === 'true';
  if (testflight) {
    if (!staging || (profile && profile !== 'ios-testflight')) {
      throw new Error('TestFlight requires the isolated Banana-Test iOS profile');
    }
    if ((process.env.EAS_BUILD_PLATFORM && process.env.EAS_BUILD_PLATFORM !== 'ios') ||
        (process.env.EAS_BUILD === 'true' && process.env.EAS_BUILD_PLATFORM !== 'ios') ||
        process.env.BANANA_PLAY_INTERNAL_TARGET === 'true' || playClosed) {
      throw new Error('TestFlight builds are iOS only and cannot target Google Play');
    }
  }
  if (playClosed) authorizePlayClosed(process.env, config, __dirname);
  if (profile === 'play-internal' || process.env.BANANA_PLAY_INTERNAL_TARGET === 'true') {
    if (!staging || profile === 'production') throw new Error('Play internal builds require Banana-Test');
    authorizePlayInternal(process.env, __dirname);
  }
  const appleAuth = process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED === 'true';
  // EAS evaluates app config before the remote worker supplies EAS_BUILD_PROFILE.
  // The explicit profile marker is allowed only during that pre-worker evaluation;
  // the hosted worker must still identify itself as ios-testflight.
  const appleProfile = profile === 'ios-testflight' || (!profile &&
    process.env.BANANA_TESTFLIGHT_TARGET === 'true' && !process.env.EAS_BUILD);
  if (appleAuth && (!staging || !testflight || !appleProfile ||
      (process.env.EAS_BUILD_PLATFORM && process.env.EAS_BUILD_PLATFORM !== 'ios'))) {
    throw new Error('Apple authentication requires the isolated Banana-Test iOS TestFlight profile');
  }
  if (process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' && (!staging || profile === 'production')) {
    throw new Error('Phone authentication is currently allowed only in Banana-Test builds');
  }
  if (process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' &&
      !validPhoneCaptchaConfig(process.env.EXPO_PUBLIC_PHONE_CAPTCHA_SITE_KEY, process.env.EXPO_PUBLIC_PHONE_CAPTCHA_ORIGIN)) {
    throw new Error('Phone authentication requires a registered CAPTCHA site key and HTTPS origin');
  }
  if (staging || testflight || profile === 'preview' || profile === 'simulator' || profile === 'play-internal') {
    if (!staging || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '')) {
      throw new Error('A Banana-Test URL and publishable key are required for preview builds');
    }
  }
  if (staging && profile === 'production') throw new Error('Production cannot target Banana-Test');
  // Easy Access is a development-only candidate. Previous production signing
  // authorization does not apply to new source changes. Keep offline preflight
  // and isolated staging available, but deny actual production build requests.
  if (productionRequested(process.env)) {
    throw new Error('Production EAS builds are locked for Easy Access development');
  }
  if (process.env.EAS_BUILD === 'true' && !staging) {
    throw new Error('Unrecognized hosted build target');
  }
  if (!staging) return config;
  const privacy = structuredClone(iosPrivacyManifest);
  if (pushEnabled) {
    // An opted-in routing token is linked to the tester account; no tracking.
    privacy.NSPrivacyCollectedDataTypes.push({
      NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeDeviceID',
      NSPrivacyCollectedDataTypeLinked: true,
      NSPrivacyCollectedDataTypeTracking: false,
      NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
    });
  }
  if (process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true') {
    privacy.NSPrivacyCollectedDataTypes.push({
      NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypePhoneNumber',
      NSPrivacyCollectedDataTypeLinked: true,
      NSPrivacyCollectedDataTypeTracking: false,
      NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
    });
  }
  return {
    ...config,
    name: 'Banana Test',
    scheme: 'bananamarket-test',
    android: { ...config.android, package: playClosed ? 'com.bananamarketplace.app' : 'com.bananamarketplace.app.staging' },
    plugins: [...(config.plugins || []), ...(appleAuth ? ['expo-apple-authentication'] : []), ...(pushEnabled ? ['expo-notifications'] : [])],
    ios: { ...config.ios, bundleIdentifier: 'com.bananamarketplace.app.staging', privacyManifests: privacy,
      ...(appleAuth ? { usesAppleSignIn: true } : {}) },
  };
};
