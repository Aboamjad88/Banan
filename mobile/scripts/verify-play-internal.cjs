// Offline only. This script cannot build, upload, submit or spend money.
const assert = require('node:assert/strict');
const eas = require('../eas.json');
const { verify: verifyPreview } = require('./verify-preview-profile.cjs');

function verifyPlayInternal(config) {
  verifyPreview(config);
  const profile = config.build['play-internal'];
  assert.ok(profile && typeof profile === 'object' && !Array.isArray(profile), 'Missing Play staging profile');
  // Exact allowlist prevents inherited or platform-specific environment and command overrides.
  assert.deepEqual(Object.keys(profile).sort(),
    ['extends', 'distribution', 'channel', 'autoIncrement', 'android', 'env'].sort());
  assert.equal(profile.extends, 'preview');
  assert.equal(profile.distribution, 'store');
  assert.equal(profile.channel, 'banana-test-play-internal');
  assert.equal(profile.autoIncrement, false);
  assert.equal(profile.autoSubmit, undefined);
  assert.deepEqual(profile.android, { buildType: 'app-bundle' });
  assert.deepEqual(profile.env, { BANANA_PLAY_INTERNAL_TARGET: 'true' });
  return true;
}

if (require.main === module) {
  verifyPlayInternal(eas);
  console.log('PASS: offline Banana-Test Play internal profile; no build or upload started.');
}
module.exports = { verifyPlayInternal };
