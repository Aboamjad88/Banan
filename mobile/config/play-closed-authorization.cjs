// Closed Play testing uses the registered Android application ID, but never production data.
// Preserve the existing exact-source / zero-cost build interlock.
const { authorizePlayInternal } = require('./play-internal-authorization.cjs');
const TEST_URL = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const PROJECT = '0b642f87-9adb-4b60-a27d-0a4ac543adbb';

function authorizePlayClosed(env, config, directory) {
  if (env.BANANA_PLAY_CLOSED_TARGET !== 'true' ||
      (env.EAS_BUILD_PROFILE && env.EAS_BUILD_PROFILE !== 'play-closed') ||
      (env.EAS_BUILD_PLATFORM && env.EAS_BUILD_PLATFORM !== 'android') ||
      (env.EAS_BUILD_PROJECT_ID && env.EAS_BUILD_PROJECT_ID !== PROJECT) ||
      (env.EAS_BUILD === 'true' && (env.EAS_BUILD_PROFILE !== 'play-closed' || env.EAS_BUILD_PLATFORM !== 'android')) ||
      env.BANANA_PRODUCTION_TARGET === 'true' || env.BANANA_TESTFLIGHT_TARGET === 'true' ||
      env.BANANA_PLAY_INTERNAL_TARGET === 'true' || env.BANANA_IOS_PRODUCTION_PREFLIGHT === 'true' ||
      env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true' || env.EXPO_PUBLIC_APPLE_AUTH_ENABLED === 'true' ||
      env.EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS === 'true' || env.EXPO_PUBLIC_BANANA_GROWTH_METRICS === 'true' ||
      env.EXPO_PUBLIC_SUPABASE_URL !== TEST_URL ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '') ||
      config.owner !== 'aboamjad' || config.slug !== 'banana-marketplace' ||
      config.extra?.eas?.projectId !== PROJECT ||
      config.android?.package !== 'com.bananamarketplace.app' || config.android?.allowBackup !== false) {
    throw new Error('Play closed target requires exact Android identity, isolated Banana-Test, and exclusive profile');
  }
  authorizePlayInternal({
    ...env,
    BANANA_PLAY_INTERNAL_APPROVED_SHA: env.BANANA_PLAY_CLOSED_APPROVED_SHA,
    BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED: env.BANANA_PLAY_CLOSED_ZERO_COST_CONFIRMED
  }, directory);
  return true;
}

module.exports = { authorizePlayClosed };
