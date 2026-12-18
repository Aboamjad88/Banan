// Offline checks only. This script never contacts EAS or Apple.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('../app.json').expo;
const eas = require('../eas.json');
const configure = require('../app.config.js');
const stagingUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';

function verify(config, profiles) {
  const preview = profiles.build.preview;
  const simulator = profiles.build.simulator;
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.distribution, 'internal');
  assert.notEqual(preview.ios?.simulator, true);
  assert.equal(preview.channel, 'banana-test-preview');
  assert.notEqual(preview.autoSubmit, true);
  assert.equal(simulator.extends, 'preview');
  assert.equal(simulator.ios?.simulator, true);
  assert.equal(simulator.environment ?? preview.environment, 'preview');
  assert.equal(simulator.channel ?? preview.channel, 'banana-test-preview');
  assert.equal(simulator.distribution ?? preview.distribution, 'internal');
  assert.notEqual(simulator.autoSubmit, true);
  assert.notEqual(config.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
  const staging = configure({ config });
  assert.equal(staging.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
  const privacy = staging.ios.privacyManifests;
  assert.equal(privacy?.NSPrivacyTracking, false);
  assert.deepEqual(privacy.NSPrivacyTrackingDomains ?? [], []);
  const expectedTypes = ['Name', 'EmailAddress', 'UserID', 'PhotosorVideos',
    'EmailsOrTextMessages', 'OtherUserContent', 'CustomerSupport', 'OtherDataTypes'];
  if (process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED === 'true') expectedTypes.push('PhoneNumber');
  const entries = privacy.NSPrivacyCollectedDataTypes;
  assert.equal(entries.length, expectedTypes.length);
  for (const type of expectedTypes) {
    const matches = entries.filter(e => e.NSPrivacyCollectedDataType === 'NSPrivacyCollectedDataType' + type);
    assert.equal(matches.length, 1, 'Missing or duplicate iOS privacy type: ' + type);
    assert.equal(matches[0].NSPrivacyCollectedDataTypeLinked, true);
    assert.equal(matches[0].NSPrivacyCollectedDataTypeTracking, false);
    assert.deepEqual(matches[0].NSPrivacyCollectedDataTypePurposes, ['NSPrivacyCollectedDataTypePurposeAppFunctionality']);
  }
  assert.equal(staging.scheme, 'bananamarket-test');
  assert.equal(staging.name, 'Banana Test');
  assert.equal(staging.icon, './assets/banana-marketplace-icon.png');
  assert.equal(staging.ios.icon ?? staging.icon, staging.icon);
  assert.equal(staging.android.icon ?? staging.icon, staging.icon);
}

function pngInfo(filename) {
  const bytes = fs.readFileSync(path.join(root, filename));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(bytes.toString('ascii', 12, 16), 'IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), color: bytes[25] };
}

if (require.main === module) {
  // Offline placeholder is never written into a build or uploaded.
  process.env.EXPO_PUBLIC_SUPABASE_URL = stagingUrl;
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_offline_validation';
  process.env.EAS_BUILD_PROFILE = 'preview';
  verify(app, eas);
  const icon = pngInfo('assets/banana-marketplace-icon.png');
  assert.equal(icon.width, icon.height);
  assert.ok(icon.width >= 1024);
  assert.equal(icon.color, 2, 'Native icon must be opaque RGB');
  assert.deepEqual(pngInfo('store/app-store-icon.png'), { width: 1024, height: 1024, color: 2 });
  const play = pngInfo('store/google-play-icon.png');
  assert.equal(play.width, 512);
  assert.equal(play.height, 512);
  console.log('Offline iOS preview, privacy declarations, simulator and native icon checks passed.');
}
module.exports = { verify, pngInfo };
