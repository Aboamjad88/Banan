'use strict';
// Static configuration gate only. Effective EAS environment and APK isolation
// must still be verified separately before sharing a build.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function verify(config) {
  assert.ok(config && typeof config === 'object' && !Array.isArray(config), 'EAS config must be an object');
  const preview = config.build?.preview;
  const production = config.build?.production;
  assert.ok(preview && production, 'Both preview and production profiles are required');
  assert.equal(preview.extends, undefined, 'Preview must not inherit another build profile');
  assert.ok(preview.autoSubmit === undefined || preview.autoSubmit === false, 'Preview autoSubmit must be false or absent');
  assert.equal(preview.autoIncrement, false, 'Preview must explicitly disable version auto-increment');
  assert.ok(preview.developmentClient === undefined || preview.developmentClient === false, 'Preview developmentClient must be false or absent');
  assert.equal(preview.distribution, 'internal', 'Preview must use internal distribution');
  assert.equal(preview.environment, 'preview', 'Preview must use EAS preview environment');
  assert.equal(preview.android?.buildType, 'apk', 'Preview must produce an installable APK');
  assert.equal(preview.android?.gradleCommand, undefined, 'Preview must not override the APK Gradle command');
  for (const [platform, settings] of [['android', preview.android], ['ios', preview.ios]]) {
    assert.ok(!settings || !Object.hasOwn(settings, 'env') || (settings.env !== null && typeof settings.env === 'object' && !Array.isArray(settings.env) && Object.keys(settings.env).length === 0), `Preview ${platform} must not embed inline or malformed environment variables`);
  }
  assert.equal(preview.channel, 'banana-test-preview', 'Preview must use the staging update channel');
  assert.equal(production.extends, undefined, 'Production must not inherit another build profile');
  assert.equal(production.environment, 'production', 'Production environment must be distinct');
  assert.equal(production.channel, 'production', 'Production must use the production update channel');
  assert.equal(production.android?.buildType, 'app-bundle', 'Production Android must use an app bundle');
  assert.ok(production.autoSubmit === undefined || production.autoSubmit === false, 'Production autoSubmit must be false or absent');
  assert.deepEqual(production.env, { BANANA_PRODUCTION_TARGET: 'true' }, 'Production must use only the non-secret interlock marker; no inline or malformed environment variables');
  for (const [platform, settings] of [['android', production.android], ['ios', production.ios]]) {
    assert.ok(!settings || !Object.hasOwn(settings, 'env') || (settings.env !== null && typeof settings.env === 'object' && !Array.isArray(settings.env) && Object.keys(settings.env).length === 0), `Production ${platform} must not override environment variables`);
  }
  assert.ok(!preview.ios || !Object.hasOwn(preview.ios, 'simulator') || preview.ios.simulator === false, 'Preview iOS must target physical devices');
  assert.notEqual(preview.channel, production.channel, 'Preview must not receive production updates');
  assert.notEqual(preview.environment, production.environment, 'Preview must not use production environment');
  assert.ok(!Object.hasOwn(preview, 'env') || (preview.env !== null && typeof preview.env === 'object' && !Array.isArray(preview.env) && Object.keys(preview.env).length === 0), 'Preview must not set inline or malformed environment variables');
  return true;
}

if (require.main === module) {
  const filename = process.argv[2] || path.resolve(__dirname, '..', 'eas.json');
  try {
    verify(JSON.parse(fs.readFileSync(filename, 'utf8')));
    console.log('PASS: static EAS Android preview profile gate (runtime isolation not verified)');
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
module.exports = { verify };
