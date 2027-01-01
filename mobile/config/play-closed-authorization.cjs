// Closed Play testing uses the registered Android application ID, but never production data.
// Require an exact approved clean source. Paid authorization is separate from the zero-cost path.
const { execFileSync } = require('node:child_process');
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
  let actualSha, clean;
  if (env.EAS_BUILD === 'true') {
    actualSha = env.EAS_BUILD_GIT_COMMIT_HASH;
    clean = true;
  } else {
    try {
      actualSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: directory, encoding: 'utf8' }).trim();
      clean = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: directory, encoding: 'utf8' }).trim() === '';
    } catch {
      throw new Error('Cannot verify local Git source for closed Play build');
    }
  }
  const zero = env.BANANA_PLAY_CLOSED_APPROVED_SHA === actualSha &&
    env.BANANA_PLAY_CLOSED_ZERO_COST_CONFIRMED === 'true' && !env.BANANA_PLAY_CLOSED_PAID_APPROVAL;
  const paid = env.BANANA_PLAY_CLOSED_PAID_APPROVAL === actualSha + ':USD1' &&
    !env.BANANA_PLAY_CLOSED_ZERO_COST_CONFIRMED && !env.BANANA_PLAY_CLOSED_APPROVED_SHA;
  if (!/^[0-9a-f]{40}$/.test(actualSha || '') || !clean || !(zero || paid)) {
    throw new Error('Closed Play build requires exact clean source and one explicit cost authorization');
  }
  return true;
}

module.exports = { authorizePlayClosed };
