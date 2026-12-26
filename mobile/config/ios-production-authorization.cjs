// Production iPhone v1.0 release only. Fail closed on a different backend,
// rotated key, conflicting staging marker, unsupported platform or identity.
const { createHash } = require('node:crypto');
const PRODUCTION_URL = 'https://htmxeutnqgrzzrwchbpp.supabase.co';
const PROJECT_ID = '0b642f87-9adb-4b60-a27d-0a4ac543adbb';
const KEY_SHA256 = 'a0ff473d4a99cba7ac6602c083bfa7178a63308369aca0f8e5a7fa9513d5bb73';
const BUNDLE_ID = 'com.bananamarketplace.app';

function productionRequested(env) {
  return env.BANANA_PRODUCTION_TARGET === 'true' ||
    env.EAS_BUILD_PROFILE === 'production' ||
    env.EXPO_PUBLIC_SUPABASE_URL === PRODUCTION_URL;
}

function authorizeIosProduction(env, config) {
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
  const keyMatches = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key) &&
    createHash('sha256').update(key).digest('hex') === KEY_SHA256;
  if (env.BANANA_PRODUCTION_TARGET !== 'true' ||
      (env.EAS_BUILD_PROFILE && env.EAS_BUILD_PROFILE !== 'production') ||
      (env.EAS_BUILD_PLATFORM && env.EAS_BUILD_PLATFORM !== 'ios') ||
      (env.EAS_BUILD_PROJECT_ID && env.EAS_BUILD_PROJECT_ID !== PROJECT_ID) ||
      (env.EAS_BUILD === 'true' && (env.EAS_BUILD_PROFILE !== 'production' || env.EAS_BUILD_PLATFORM !== 'ios' || env.EAS_BUILD_PROJECT_ID !== PROJECT_ID)) ||
      env.BANANA_IOS_PRODUCTION_PREFLIGHT === 'true' ||
      env.BANANA_TESTFLIGHT_TARGET === 'true' ||
      env.BANANA_PLAY_INTERNAL_TARGET === 'true' ||
      env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' ||
      env.EXPO_PUBLIC_SUPABASE_URL !== PRODUCTION_URL || !keyMatches ||
      config.owner !== 'aboamjad' || config.slug !== 'banana-marketplace' ||
      config.extra?.eas?.projectId !== PROJECT_ID ||
      config.ios?.bundleIdentifier !== BUNDLE_ID ||
      config.scheme !== 'bananamarket' || config.version !== '1.0.0') {
    throw new Error('Production iPhone build authorization rejected (identity, backend, key, profile or platform mismatch)');
  }
  // Metadata is public and local; this is not a credential or a release token.
  return true;
}

module.exports = { authorizeIosProduction, productionRequested };
