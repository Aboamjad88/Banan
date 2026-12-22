import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const config = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));
const profiles = config.build ?? {};
const preview = profiles.preview ?? {};
const production = profiles.production ?? {};

test('Android tester profile is internal APK only, never production', () => {
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.channel, 'banana-test-preview');
  assert.equal(preview.android?.buildType, 'apk');
  assert.equal(preview.autoIncrement, false);
  assert.notEqual(preview.channel, production.channel);
  assert.notEqual(preview.environment, production.environment);
});

test('Preview and simulator profiles cannot embed environment overrides', () => {
  for (const [name, profile] of [['preview', preview], ['simulator', profiles.simulator ?? {}]]) {
    assert.equal(Object.hasOwn(profile, 'env'), false, name + ' must use remotely verified EAS environment');
    assert.equal(Object.hasOwn(profile, 'developmentClient'), false, name + ' must not require a dev client');
    assert.equal(Object.hasOwn(profile.android ?? {}, 'gradleCommand'), false, name + ' must not override APK task');
  }
  assert.equal(profiles.simulator?.extends, 'preview');
});

test('Production release profile remains separate and builds an Android app bundle', () => {
  assert.equal(production.environment, 'production');
  assert.equal(production.channel, 'production');
  assert.equal(production.android?.buildType, 'app-bundle');
  assert.equal(production.autoIncrement, true);
  assert.deepEqual(production.env, { BANANA_PRODUCTION_TARGET: 'true' });
});
