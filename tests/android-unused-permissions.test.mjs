import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = JSON.parse(readFileSync(new URL('../mobile/app.json', import.meta.url), 'utf8')).expo;

test('Android staging and release manifests block unused sensitive permissions', () => {
  const blocked = new Set(app.android?.blockedPermissions ?? []);
  for (const permission of [
    'android.permission.CAMERA',
    'android.permission.RECORD_AUDIO',
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.WRITE_EXTERNAL_STORAGE',
  ]) {
    assert.ok(blocked.has(permission), permission + ' must be blocked even if a dependency adds it to the manifest');
  }
});

test('image picker stays library-only and cannot silently re-enable camera or microphone access', () => {
  const picker = app.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-image-picker');
  assert.ok(picker, 'expo-image-picker configuration missing');
  assert.equal(picker[1].cameraPermission, false);
  assert.equal(picker[1].microphonePermission, false);
});
