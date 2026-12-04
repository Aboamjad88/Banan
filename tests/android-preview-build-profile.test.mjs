import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const config = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

test('Android tester build remains a private installable APK', () => {
  assert.equal(config.build.preview.distribution, 'internal');
  assert.equal(config.build.preview.environment, 'preview');
  assert.equal(config.build.preview.android.buildType, 'apk');
});

test('production Android release remains a store bundle, not a tester APK', () => {
  assert.equal(config.build.production.environment, 'production');
  assert.equal(config.build.production.android.buildType, 'app-bundle');
});

test('simulator profile cannot silently replace the private Android tester build', () => {
  assert.equal(config.build.simulator.extends, 'preview');
  assert.equal(config.build.simulator.ios.simulator, true);
});
