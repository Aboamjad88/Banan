import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const configure = require('../mobile/app.config.js');
const config = require('../mobile/app.json').expo;
const eas = require('../mobile/eas.json');
const stagingUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const dummyUrl = 'https://banana-offline-production.invalid';
const key = 'sb_publishable_offline_validation';
const controlled = [
  'EAS_BUILD_PROFILE', 'EAS_BUILD', 'EAS_BUILD_PLATFORM', 'CI', 'EXPO_OFFLINE',
  'BANANA_PRODUCTION_TARGET', 'BANANA_IOS_PRODUCTION_PREFLIGHT',
  'BANANA_TESTFLIGHT_TARGET', 'BANANA_PLAY_INTERNAL_TARGET', 'BANANA_PLAY_CLOSED_TARGET',
  'EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'EXPO_PUBLIC_PHONE_AUTH_ENABLED', 'EXPO_PUBLIC_APPLE_AUTH_ENABLED', 'EXPO_PUBLIC_BANANA_GROWTH_METRICS', 'EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS',
];
function evaluate(env) {
  const saved = Object.fromEntries(controlled.map(k => [k, process.env[k]]));
  try {
    for (const k of controlled) delete process.env[k];
    Object.assign(process.env, env);
    return configure({config: structuredClone(config)});
  } finally {
    for (const k of controlled) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}
const offline = {
  BANANA_IOS_PRODUCTION_PREFLIGHT: 'true', EAS_BUILD_PROFILE: 'production',
  CI: '1', EXPO_OFFLINE: '1', EXPO_PUBLIC_SUPABASE_URL: dummyUrl,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
};
const stage = { EXPO_PUBLIC_SUPABASE_URL: stagingUrl, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key };

test('production EAS profile declares client and worker interlock marker', () => {
  assert.equal(eas.build.production.env.BANANA_PRODUCTION_TARGET, 'true');
  assert.equal(eas.build.production.environment, 'production');
  assert.notEqual(eas.build['ios-testflight'].env.BANANA_PRODUCTION_TARGET, 'true');
});
test('production client config evaluation is locked before remote profile exists', () => {
  assert.throws(() => evaluate({...eas.build.production.env}), /Production EAS builds are locked/);
});
test('production worker remains locked even with non-staging publishable settings', () => {
  assert.throws(() => evaluate({EAS_BUILD_PROFILE:'production', EAS_BUILD:'true', EAS_BUILD_PLATFORM:'ios', EXPO_PUBLIC_SUPABASE_URL:'https://not-a-real-project.invalid', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key}), /Production EAS builds are locked/);
});
test('production profile cannot masquerade as staging', () => {
  assert.throws(() => evaluate({...stage, EAS_BUILD_PROFILE:'production'}), /Production cannot target Banana-Test/);
  assert.throws(() => evaluate({...stage, BANANA_PRODUCTION_TARGET:'true'}), /Production EAS builds are locked/);
});
test('unidentified non-staging remote worker is locked', () => {
  assert.throws(() => evaluate({EAS_BUILD:'true', EAS_BUILD_PLATFORM:'ios'}), /Unrecognized hosted build target/);
});
test('exact local unsigned offline preflight still works', () => {
  const out = evaluate(offline);
  assert.equal(out.ios.bundleIdentifier, 'com.bananamarketplace.app');
  assert.equal(out.ios.privacyManifests.NSPrivacyTracking, false);
});
for (const invalid of [{EAS_BUILD:'true'}, {EAS_BUILD_PLATFORM:'ios'}, {BANANA_PRODUCTION_TARGET:'true'}, {EXPO_OFFLINE:'0'}, {EXPO_PUBLIC_SUPABASE_URL:stagingUrl}, {EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'wrong'}, {EXPO_PUBLIC_APPLE_AUTH_ENABLED:'true'}]) {
  test('offline preflight rejects '+Object.keys(invalid)[0]+' override', () => {
    assert.throws(() => evaluate({...offline,...invalid}), /Production preflight requires offline CI/);
  });
}
test('existing isolated signed TestFlight config still works', () => {
  const out = evaluate({...stage, EAS_BUILD:'true', EAS_BUILD_PLATFORM:'ios', EAS_BUILD_PROFILE:'ios-testflight', ...eas.build['ios-testflight'].env});
  assert.equal(out.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
  assert.equal(out.ios.privacyManifests.NSPrivacyTracking, false);
});
test('growth flag rejects production or unidentified backend', () => {
  assert.throws(() => evaluate({ ...stage, EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_BANANA_GROWTH_METRICS: 'true' }), /Growth metrics require Banana-Test/);
  assert.throws(() => evaluate({ EXPO_PUBLIC_BANANA_GROWTH_METRICS: 'true' }), /Growth metrics require Banana-Test/);
});
test('preview config and ordinary local config remain functional', () => {
  assert.equal(evaluate({...stage,EAS_BUILD_PROFILE:'preview'}).ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
  assert.deepEqual(evaluate({}),config);
});
