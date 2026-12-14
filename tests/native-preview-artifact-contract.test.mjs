import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));
const expo = JSON.parse(readFileSync(new URL('../mobile/app.json', import.meta.url), 'utf8')).expo;

test('friend-test Android build must remain internal, APK-only, and on a separate update channel', () => {
  const preview = eas.build?.preview;
  const production = eas.build?.production;
  assert.ok(preview && production, 'preview and production profiles must exist');
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.android?.buildType, 'apk');
  assert.equal(preview.channel, 'banana-test-preview');
  assert.notEqual(preview.channel, production.channel);
  assert.notEqual(preview.environment, production.environment);
  assert.equal(production.android?.buildType, 'app-bundle');
  assert.equal(production.environment, 'production');
  assert.equal(preview.autoSubmit, undefined, 'preview must not automatically submit to stores');
});

test('Android staging builds must not silently allow backups, cleartext, or unused recording permissions', () => {
  assert.equal(expo.android?.allowBackup, false);
  const buildProperties = expo.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-build-properties')?.[1];
  assert.equal(buildProperties?.android?.usesCleartextTraffic, false);
  for (const permission of ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO']) {
    assert.ok(expo.android?.blockedPermissions?.includes(permission), permission + ' must be blocked');
  }
});
