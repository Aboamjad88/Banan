// Offline check only. Does not build, sign, upload, or submit anything.
const assert = require('node:assert/strict');
const { verify: verifyPreview } = require('./verify-preview-profile.cjs');

function verifyPlayClosed(config) {
  verifyPreview(config);
  const profile = config.build['play-closed'];
  assert.deepEqual(profile, {
    extends: 'preview', distribution: 'store', channel: 'banana-test-play-closed',
    autoIncrement: false, android: { buildType: 'app-bundle', resourceClass: 'medium', credentialsSource: 'remote' },
    env: { BANANA_PLAY_CLOSED_TARGET: 'true' }
  }, 'Closed Play profile must remain isolated and never auto-submit');
  return true;
}
if (require.main === module) {
  verifyPlayClosed(require('../eas.json'));
  console.log('PASS: offline Play closed-test AAB profile');
}
module.exports = { verifyPlayClosed };
