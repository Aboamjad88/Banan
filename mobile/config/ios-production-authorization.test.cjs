const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeIosProduction, productionRequested } = require('./ios-production-authorization.cjs');
const appConfig = require('../app.config.js');
const base = require('../app.json').expo;
const key = process.env.BANANA_VERIFY_PRODUCTION_PUBLISHABLE_KEY;

const env = {
  BANANA_PRODUCTION_TARGET: 'true',
  EXPO_PUBLIC_SUPABASE_URL: 'https://htmxeutnqgrzzrwchbpp.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
};
const deny = (input, config = base) =>
  assert.throws(() => authorizeIosProduction(input, config), /authorization rejected/);

test('only exact production target requested; staging never treated as production', () => {
  assert.equal(productionRequested(env), true);
  assert.equal(productionRequested({ EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co', EAS_BUILD_PROFILE: 'ios-testflight' }), false);
});
test('real production config and remote worker require exact key and iOS identity', { skip: !key }, () => {
  assert.equal(authorizeIosProduction(env, base), true);
  assert.equal(authorizeIosProduction({ ...env, EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'ios', EAS_BUILD_PROJECT_ID: base.extra.eas.projectId }, base), true);
});
test('production target rejects wrong, missing, staged and privileged keys', () => {
  for (const candidate of ['', 'sb_publishable_wrong', 'sb_secret_dummy', 'legacy-jwt', undefined]) {
    deny({ ...env, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: candidate });
  }
  deny({ ...env, EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co' });
  deny({ ...env, EXPO_PUBLIC_SUPABASE_URL: 'https://banana-offline-production.invalid' });
});
test('production denies Android, wrong profile, simulator/staging markers and wrong identity', () => {
  for (const invalid of [
    { BANANA_PRODUCTION_TARGET: 'false' },
    { EAS_BUILD_PLATFORM: 'android' },
    { EAS_BUILD_PROFILE: 'preview' },
    { EAS_BUILD_PROJECT_ID: 'wrong-project' },
    { EAS_BUILD: 'true' },
    { BANANA_TESTFLIGHT_TARGET: 'true' },
    { BANANA_PLAY_INTERNAL_TARGET: 'true' },
    { BANANA_IOS_PRODUCTION_PREFLIGHT: 'true' },
    { EXPO_PUBLIC_PHONE_AUTH_ENABLED: 'true' },
  ]) deny({ ...env, ...invalid });
  deny(env, { ...base, ios: { ...base.ios, bundleIdentifier: base.ios.bundleIdentifier + '.staging' } });
  deny(env, { ...base, scheme: 'bananamarket-test' });
  deny(env, { ...base, extra: { eas: { projectId: 'other' } } });
  deny(env, { ...base, owner: 'other' });
  deny(env, { ...base, version: '2.0.0' });
});
test('resolved production config uses iPhone-only manifest; staging remains isolated', { skip: !key }, () => {
  const previous = process.env;
  try {
    process.env = { ...env };
    const production = appConfig({ config: structuredClone(base) });
    assert.deepEqual(production.platforms, ['ios']);
    assert.equal(production.ios.supportsTablet, false);
    assert.equal(production.ios.privacyManifests.NSPrivacyCollectedDataTypes.length, 13);
    assert.equal(production.ios.privacyManifests.NSPrivacyAccessedAPITypes.length, 3);
    process.env = { EAS_BUILD_PROFILE: 'ios-testflight', EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'ios', BANANA_TESTFLIGHT_TARGET: 'true', EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_staging_dummy' };
    const staging = appConfig({ config: structuredClone(base) });
    assert.equal(staging.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
    assert.equal(staging.scheme, 'bananamarket-test');
    assert.equal(staging.ios.privacyManifests.NSPrivacyCollectedDataTypes.length, 8);
  } finally { process.env = previous; }
});
