import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

test('preview builds stay internal while Android production builds use app bundles', async () => {
  const eas = await readJson('../mobile/eas.json');
  assert.equal(eas.build.preview.distribution, 'internal');
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.production.android.buildType, 'app-bundle');
  assert.notEqual(eas.build.production.distribution, 'internal');
});

test('mobile identifiers and Android backup protections remain configured', async () => {
  const { expo } = await readJson('../mobile/app.json');
  assert.equal(expo.ios.bundleIdentifier, 'com.bananamarketplace.app');
  assert.equal(expo.android.package, 'com.bananamarketplace.app');
  assert.equal(expo.android.allowBackup, false);
  assert.equal(expo.ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
});

test('mobile photo picker does not request unnecessary camera or microphone access', async () => {
  const { expo } = await readJson('../mobile/app.json');
  const picker = expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-image-picker');
  assert.ok(picker, 'expo-image-picker plugin must be configured');
  assert.equal(picker[1].cameraPermission, false);
  assert.equal(picker[1].microphonePermission, false);
});

test('internal previews cannot silently use production build environment or submit to stores', async () => {
  const eas = await readJson('../mobile/eas.json');
  assert.equal(eas.build.preview.environment, 'preview');
  assert.equal(eas.build.preview.distribution, 'internal');
  assert.equal(eas.build.production.environment, 'production');
  for (const [profileName, profile] of Object.entries(eas.build)) {
    assert.notEqual(profile.autoSubmit, true, `${profileName} must not auto-submit to stores`);
  }
});

test('safety CI retains least-privilege checkout and never deploys', async () => {
  const workflow = await readFile(new URL('../.github/workflows/banana-safety-tests.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^permissions:\s*\n\s+contents: read\s*$/m);
  assert.match(workflow, /uses: actions\/checkout@v4\s*\n\s+with:\s*\n\s+persist-credentials: false/m);
  assert.match(workflow, /^\s+timeout-minutes: 20\s*$/m);
  assert.doesNotMatch(workflow, /^\s+(?:deploy|publish|release|submit):\s*$/m);
  assert.doesNotMatch(workflow, /\b(?:eas submit|eas build|npm publish|gh release create)\b/i);
});
