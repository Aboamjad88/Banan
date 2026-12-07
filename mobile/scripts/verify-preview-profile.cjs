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
  assert.equal(preview.distribution, 'internal', 'Preview must use internal distribution');
  assert.equal(preview.environment, 'preview', 'Preview must use EAS preview environment');
  assert.equal(preview.android?.buildType, 'apk', 'Preview must produce an installable APK');
  assert.equal(preview.channel, 'banana-test-preview', 'Preview must use the staging update channel');
  assert.equal(production.environment, 'production', 'Production environment must be distinct');
  assert.notEqual(preview.channel, production.channel, 'Preview must not receive production updates');
  assert.notEqual(preview.environment, production.environment, 'Preview must not use production environment');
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
