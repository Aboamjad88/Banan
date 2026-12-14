import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = JSON.parse(readFileSync(new URL('../mobile/app.json', import.meta.url), 'utf8')).expo;
const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));
const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('friend-test preview remains an internal Android APK on an isolated EAS environment and update channel', () => {
  const preview = eas.build.preview;
  const production = eas.build.production;
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.android.buildType, 'apk');
  assert.equal(preview.channel, 'banana-test-preview');
  assert.notEqual(preview.environment, production.environment);
  assert.notEqual(preview.channel, production.channel);
  assert.equal(production.android.buildType, 'app-bundle');
});

test('staging build checks Expo project identity and Android data protections before requesting a cloud build', () => {
  assert.equal(app.owner, 'aboamjad');
  assert.equal(app.extra.eas.projectId, '0b642f87-9adb-4b60-a27d-0a4ac543adbb');
  assert.equal(app.android.package, 'com.bananamarketplace.app');
  assert.equal(app.android.allowBackup, false);
  const buildProperties = app.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-build-properties')?.[1];
  assert.equal(buildProperties?.android?.usesCleartextTraffic, false);
  assert.match(workflow, /assert\.equal\(app\.android\?\.allowBackup, false/);
  assert.match(workflow, /buildProperties\?\.android\?\.usesCleartextTraffic, false/);
  assert.match(workflow, /assert\.equal\(preview\.android\?\.buildType, 'apk'/);
});

test('staging build requires explicit commit-bound EAS environment approval', () => {
  assert.match(workflow, /APPROVED_EAS_PREVIEW_BUILD_SHA/);
  assert.match(workflow, /APPROVED_EAS_PREVIEW_BUILD_SHA.*!=.*CURRENT_BUILD_SHA/);
  assert.match(workflow, /github\.sha/);
  assert.match(workflow, /build --platform android --profile preview/);
  assert.doesNotMatch(workflow, /--auto-submit|eas submit/);
});
