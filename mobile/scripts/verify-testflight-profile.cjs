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
    env: { BANANA_TESTFLIGHT_TARGET: 'true' },
  }, 'TestFlight must use only the reviewed isolated store profile');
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
