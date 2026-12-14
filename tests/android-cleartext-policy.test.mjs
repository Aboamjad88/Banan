import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = JSON.parse(readFileSync(new URL('../mobile/app.json', import.meta.url), 'utf8')).expo;
const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('Android native configuration explicitly disables cleartext HTTP', () => {
  const buildProperties = app.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-build-properties')?.[1];
  assert.equal(buildProperties?.android?.usesCleartextTraffic, false);
});

test('manual staging build fails closed when Android cleartext protection is removed', () => {
  const identityStep = workflow.split('      - name: Verify Expo project and Android package identity before cloud build\n')[1]?.split('      - name: Validate EAS preview APK profile before cloud build\n')[0];
  assert.ok(identityStep, 'Expected native identity pre-build step');
  assert.match(identityStep, /buildProperties\?\.android\?\.usesCleartextTraffic, false,/);
});
