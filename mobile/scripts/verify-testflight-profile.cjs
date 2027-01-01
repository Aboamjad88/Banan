// Offline profile validation only: never creates credentials, builds or submits.
const assert = require('node:assert/strict');
const eas = require('../eas.json');
const { verify: verifyPreview } = require('./verify-preview-profile.cjs');

function verifyTestFlight(config) {
  verifyPreview(config);
  assert.equal(config.cli?.appVersionSource, 'remote', 'TestFlight requires remote build-number management');
  const profile = config.build['ios-testflight'];
  assert.deepEqual(profile, {
    extends: 'preview',
    distribution: 'store',
    channel: 'banana-test-testflight',
    autoIncrement: true,
    env: { BANANA_TESTFLIGHT_TARGET: 'true', EXPO_PUBLIC_APPLE_AUTH_ENABLED: 'true', EXPO_PUBLIC_BANANA_GROWTH_METRICS: 'true', EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS: 'true' },
    ios: { resourceClass: 'medium', credentialsSource: 'remote' },
  }, 'TestFlight must use only the reviewed isolated store profile');
  assert.deepEqual(config.submit?.['private-testflight'], { ios: { ascAppId: '6848997280' } }, 'Private upload must target the separate staging App Store record');
  assert.notEqual(config.build.preview.ios?.simulator, true);
  assert.notEqual(config.build.preview.ios?.withoutCredentials, true);
  assert.notEqual(config.build.preview.credentialsSource, 'local');
  assert.equal(config.build.preview.ios?.enterpriseProvisioning, undefined);
  return true;
}

if (require.main === module) {
  verifyTestFlight(eas);
  console.log('PASS: offline Banana-Test TestFlight profile; no credentials, build or upload started.');
}
module.exports = { verifyTestFlight };
