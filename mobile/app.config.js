// The build client receives the URL before the remote worker sets EAS_BUILD_PROFILE.
const iosPrivacyManifest = require('./config/ios-privacy-manifest.json');
const testUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';

module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE;
  const staging = process.env.EXPO_PUBLIC_SUPABASE_URL === testUrl;
  if (process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' && (!staging || profile === 'production')) {
    throw new Error('Phone authentication is currently allowed only in Banana-Test builds');
  }
  if (staging || profile === 'preview' || profile === 'simulator') {
    if (!staging || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '')) {
      throw new Error('A Banana-Test URL and publishable key are required for preview builds');
    }
  }
  if (!staging) return config;
  if (profile === 'production') throw new Error('Production cannot target Banana-Test');
  return {
    ...config,
    name: 'Banana Test',
    scheme: 'bananamarket-test',
    android: { ...config.android, package: 'com.bananamarketplace.app.staging' },
    ios: { ...config.ios, bundleIdentifier: 'com.bananamarketplace.app.staging', privacyManifests: iosPrivacyManifest },
  };
};
