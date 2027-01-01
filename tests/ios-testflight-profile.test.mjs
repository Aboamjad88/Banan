import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { verifyTestFlight } = require('../mobile/scripts/verify-testflight-profile.cjs');
const eas = require('../mobile/eas.json');
const config = require('../mobile/app.json').expo;
const configure = require('../mobile/app.config.js');
const url = 'https://cfusfmmlvifkfjymhexo.supabase.co';

test('TestFlight uses store signing, separate staging environment and no automatic submission', () => {
  assert.equal(verifyTestFlight(eas), true);
  for (const mutate of [
    c => { c.build['ios-testflight'].extends = 'production'; },
    c => { c.build['ios-testflight'].distribution = 'internal'; },
    c => { c.build['ios-testflight'].channel = 'production'; },
    c => { c.build['ios-testflight'].autoSubmit = true; },
    c => { c.build['ios-testflight'].autoIncrement = false; },
    c => { c.cli.appVersionSource = 'local'; },
    c => { c.build['ios-testflight'].environment = 'production'; },
    c => { c.build['ios-testflight'].env = {}; },
    c => { c.build.preview.ios.simulator = true; },
    c => { c.build.preview.ios.withoutCredentials = true; },
    c => { c.build.preview.credentialsSource = 'local'; },
    c => { c.build['ios-testflight'].ios.resourceClass = 'large'; },
    c => { c.build['ios-testflight'].ios.credentialsSource = 'local'; },
    c => { c.build['ios-testflight'].env.EXPO_PUBLIC_APPLE_AUTH_ENABLED = 'false'; },
    c => { c.build['ios-testflight'].env.EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS = 'false'; },
    c => { c.submit['private-testflight'].ios.ascAppId = '6850812966'; },
  ]) {
    const candidate = structuredClone(eas);
    mutate(candidate);
    assert.throws(() => verifyTestFlight(candidate));
  }
});

test('TestFlight resolves to the registered staging bundle ID, before and during EAS build', t => {
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = { BANANA_TESTFLIGHT_TARGET: 'true', EXPO_PUBLIC_SUPABASE_URL: url,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline_validation' };
  assert.equal(configure({ config }).ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
  Object.assign(process.env, { EAS_BUILD_PROFILE: 'ios-testflight', EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'ios' });
  const app = configure({ config });
  assert.equal(app.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
  assert.equal(app.name, 'Banana Test');
  assert.equal(app.scheme, 'bananamarket-test');
  assert.equal(app.ios.privacyManifests.NSPrivacyTracking, false);
});

test('TestFlight fails closed for missing/wrong backend, privileged key, production profile or non-iOS worker', t => {
  const original = process.env;
  t.after(() => { process.env = original; });
  const base = { BANANA_TESTFLIGHT_TARGET: 'true', EAS_BUILD_PROFILE: 'ios-testflight',
    EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline_validation' };
  for (const invalid of [
    { EXPO_PUBLIC_SUPABASE_URL: '' },
    { EXPO_PUBLIC_SUPABASE_URL: 'https://wrong-project.supabase.co' },
    { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' },
    { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fixture' },
    { EAS_BUILD_PROFILE: 'production' },
    { EAS_BUILD_PROFILE: 'preview' },
    { EAS_BUILD_PLATFORM: 'android' },
    { EAS_BUILD: 'true' },
    { BANANA_PLAY_INTERNAL_TARGET: 'true' },
  ]) {
    process.env = { ...base, ...invalid };
    assert.throws(() => configure({ config }), /TestFlight|Banana-Test/);
  }
  // Remote workers must not depend solely on the client-side marker.
  process.env = { EAS_BUILD_PROFILE: 'ios-testflight' };
  assert.throws(() => configure({ config }), /TestFlight/);
});
