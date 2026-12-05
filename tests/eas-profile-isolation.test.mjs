import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const eas = JSON.parse(await readFile(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

function assertSafePreviewProfiles(config) {
  const profiles = config.build ?? {};
  assert.ok(profiles.preview, 'preview profile must exist');
  assert.equal(profiles.preview.environment, 'preview');
  assert.equal(profiles.preview.distribution, 'internal');
  assert.equal(profiles.preview.android?.buildType, 'apk');
  assert.notEqual(profiles.preview.channel, profiles.production?.channel);
  function resolveProfile(name, visiting = new Set()) {
    assert.ok(Object.hasOwn(profiles, name), name + ' must reference an existing build profile');
    assert.ok(!visiting.has(name), name + ' must not participate in an inheritance cycle');
    const profile = profiles[name];
    if (name !== 'production') {
      assert.notEqual(profile.extends, 'production', name + ' must not extend production even when overrides appear safe');
    }
    if (!profile.extends) return profile;
    const parent = resolveProfile(profile.extends, new Set([...visiting, name]));
    return { ...parent, ...profile, android: { ...parent.android, ...profile.android }, env: { ...parent.env, ...profile.env } };
  }
  for (const [name, profile] of Object.entries(profiles)) {
    const effective = resolveProfile(name);
    if (name !== 'production') {
      assert.notEqual(profile.environment, 'production', name + ' must not select production EAS environment');
      assert.notEqual(profile.channel, 'production', name + ' must not select production update channel');
      assert.notEqual(effective.environment, 'production', name + ' must not inherit production environment');
      assert.equal(effective.environment, 'preview', name + ' must use the preview EAS environment');
      assert.equal(effective.distribution, 'internal', name + ' must use internal distribution');
      assert.equal(effective.android?.buildType, 'apk', name + ' must produce installable Android APKs, not store bundles');
      assert.notEqual(effective.developmentClient, true, name + ' must produce a standalone tester APK, not a development client');
      assert.equal(effective.android?.gradleCommand, undefined, name + ' must not override APK output using a custom Gradle command');
      assert.equal(effective.channel, 'banana-test-preview', name + ' must use the isolated Banana-Test preview update channel');
      assert.notEqual(effective.channel, profiles.production?.channel, name + ' must not inherit production update channel');
    }
    assert.notEqual(effective.autoSubmit, true, name + ' must never auto-submit, including inherited settings');
    for (const key of Object.keys(effective.env ?? {})) {
      assert.doesNotMatch(key, /(?:SECRET|SERVICE_ROLE|TOKEN|PASSWORD|PRIVATE_KEY)/i,
        name + ' must not embed sensitive credentials in eas.json');
    }
  }
}

test('all EAS preview-derived profiles remain separate from production and omit inline secrets', () => {
  assertSafePreviewProfiles(eas);
});

test('regression: fail on preview production channel or environment', () => {
  for (const field of ['channel', 'environment']) {
    const altered = structuredClone(eas);
    altered.build.preview[field] = 'production';
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: fail on inherited production settings or embedded credentials', () => {
  for (const change of [
    (c) => { c.build.simulator.extends = 'production'; },
    (c) => { c.build.preview.env = { SUPABASE_SERVICE_ROLE_KEY: 'fixture-only' }; },
    (c) => { c.build.preview.autoSubmit = true; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: reject transitive production inheritance, cycles, and inherited secrets', () => {
  for (const change of [
    (c) => { c.build.intermediate = { extends: 'production' }; c.build.simulator.extends = 'intermediate'; },
    (c) => { c.build.preview.extends = 'simulator'; },
    (c) => { c.build.preview.env = { PRIVATE_KEY: 'fixture-only' }; },
    (c) => { c.build.preview.autoSubmit = true; },
    (c) => { c.build.simulator.extends = 'missing-profile'; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: reject direct or transitive production ancestry even when unsafe values are overridden', () => {
  for (const change of [
    (c) => { c.build.preview.extends = 'production'; },
    (c) => { c.build.simulator.extends = 'production'; c.build.simulator.environment = 'preview'; c.build.simulator.channel = 'banana-test-preview'; },
    (c) => { c.build.intermediate = { extends: 'production', environment: 'preview', channel: 'banana-test-preview' }; c.build.simulator.extends = 'intermediate'; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: reject store distribution, production bundles, and inherited Android build overrides', () => {
  for (const change of [
    (c) => { c.build.preview.distribution = 'store'; },
    (c) => { c.build.simulator.distribution = 'store'; },
    (c) => { c.build.preview.android.buildType = 'app-bundle'; },
    (c) => { c.build.simulator.android = { buildType: 'app-bundle' }; },
    (c) => { c.build.simulator.environment = 'development'; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: reject arbitrary or inherited non-Banana-Test update channels', () => {
  for (const change of [
    (c) => { c.build.preview.channel = 'staging-other-project'; },
    (c) => { c.build.simulator.channel = 'unreviewed-preview'; },
    (c) => { delete c.build.preview.channel; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: reject development-client and custom Gradle overrides of tester APKs', () => {
  for (const change of [
    (c) => { c.build.preview.developmentClient = true; },
    (c) => { c.build.simulator.developmentClient = true; },
    (c) => { c.build.preview.android.gradleCommand = ':app:bundleRelease'; },
    (c) => { c.build.simulator.android = { gradleCommand: ':app:bundleRelease' }; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});
