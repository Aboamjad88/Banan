import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const configure = require('../mobile/app.config.js');
const base = require('../mobile/app.json').expo;
const manifest = require('../mobile/config/ios-privacy-manifest.json');
const historicalDraft = require('../release/ios-production-privacy-manifest-draft.json');
const productionDraft = require('../mobile/config/ios-privacy-manifest-production-candidate.json');

function withEnvironment(values, action) {
  const old = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    action();
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('staging contains reviewed provisional privacy declarations', () => {
  withEnvironment({
    EAS_BUILD_PROFILE: 'preview',
    EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline_validation',
  }, () => {
    assert.deepEqual(configure({ config: base }).ios.privacyManifests, manifest);
    assert.equal(manifest.NSPrivacyTracking, false);
    assert.equal(new Set(manifest.NSPrivacyCollectedDataTypes.map(e => e.NSPrivacyCollectedDataType)).size, 8);
  });
});

test('staging declarations do not change ordinary local configuration and real production is locked', () => {
  withEnvironment({
    EAS_BUILD_PROFILE: undefined,
    EXPO_PUBLIC_SUPABASE_URL: undefined,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
  }, () => assert.deepEqual(configure({ config: base }), base));
  withEnvironment({EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_SUPABASE_URL: undefined}, () =>
    assert.throws(() => configure({ config: base }), /Production EAS builds are locked/));
});

const offlineProduction = {
  BANANA_IOS_PRODUCTION_PREFLIGHT: 'true',
  EAS_BUILD_PROFILE: 'production',
  CI: '1',
  EXPO_OFFLINE: '1',
  EAS_BUILD: undefined,
  EAS_BUILD_PLATFORM: undefined,
  BANANA_TESTFLIGHT_TARGET: undefined,
  BANANA_PLAY_INTERNAL_TARGET: undefined,
  EXPO_PUBLIC_PHONE_AUTH_ENABLED: undefined,
  EXPO_PUBLIC_SUPABASE_URL: 'https://banana-offline-production.invalid',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline_validation',
};
test('offline production preflight generates provisional privacy manifest with production identity', () => {
  withEnvironment(offlineProduction, () => {
    const result = configure({ config: base });
    assert.deepEqual(result.ios.privacyManifests, productionDraft);
    assert.deepEqual(productionDraft.NSPrivacyCollectedDataTypes, historicalDraft.NSPrivacyCollectedDataTypes);
    assert.equal(productionDraft.NSPrivacyTracking, false);
    assert.deepEqual(productionDraft.NSPrivacyTrackingDomains, []);
    assert.deepEqual(productionDraft.NSPrivacyAccessedAPITypes, [
      { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
      { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['C617.1'] },
      { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime', NSPrivacyAccessedAPITypeReasons: ['35F9.1'] },
    ]);
    assert.notEqual(result.ios.privacyManifests, productionDraft);
    assert.equal(result.ios.privacyManifests.NSPrivacyCollectedDataTypes.length, 13);
    assert.equal(manifest.NSPrivacyCollectedDataTypes.length, 8);
    assert.equal(result.ios.bundleIdentifier, 'com.bananamarketplace.app');
    assert.equal(result.scheme, 'bananamarket');
    assert.equal(base.ios.privacyManifests, undefined);
  });
});
test('offline production preflight fails closed on real backend, remote workers and wrong profile', () => {
  for (const override of [
    {CI: undefined}, {EXPO_OFFLINE: undefined}, {EAS_BUILD: 'true'},
    {EAS_BUILD_PLATFORM: 'ios'}, {EAS_BUILD_PROFILE: 'preview'},
    {BANANA_TESTFLIGHT_TARGET: 'true'}, {BANANA_PLAY_INTERNAL_TARGET: 'true'},
    {EXPO_PUBLIC_PHONE_AUTH_ENABLED: 'true'},
    {EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co'},
    {EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co'},
    {EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_not_a_dummy'},
  ]) withEnvironment({...offlineProduction, ...override}, () =>
    assert.throws(() => configure({config: base}), /Production preflight requires offline CI/));
  withEnvironment(offlineProduction, () => {
    assert.throws(() => configure({config: {...base, scheme: 'bananamarket-test'}}), /Production preflight requires offline CI/);
    assert.throws(() => configure({config: {...base, ios: {...base.ios, bundleIdentifier: 'com.bananamarketplace.app.staging'}}}), /Production preflight requires offline CI/);
  });
});
