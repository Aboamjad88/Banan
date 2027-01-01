import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import playInternal from '../mobile/scripts/verify-play-internal.cjs';
import playClosed from '../mobile/scripts/verify-play-closed.cjs';
import testflight from '../mobile/scripts/verify-testflight-profile.cjs';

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
    assert.ok(profile.env === undefined || (profile.env !== null && typeof profile.env === 'object' && !Array.isArray(profile.env)),
      name + ' must declare EAS env as a key-value object before inheritance');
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
      if (name === 'play-internal') {
        playInternal.verifyPlayInternal(config);
        assert.equal(effective.distribution, 'store');
        assert.equal(effective.android?.buildType, 'app-bundle');
      } else if (name === 'play-closed') {
        playClosed.verifyPlayClosed(config);
        assert.equal(effective.distribution, 'store');
        assert.equal(effective.android?.buildType, 'app-bundle');
      } else if (name === 'ios-testflight') {
        testflight.verifyTestFlight(config);
        assert.equal(effective.distribution, 'store');
        assert.notEqual(effective.ios?.simulator, true);
      } else {
        assert.equal(effective.distribution, 'internal', name + ' must use internal distribution');
        assert.equal(effective.android?.buildType, 'apk', name + ' must produce installable Android APKs');
      }
      assert.notEqual(effective.developmentClient, true, name + ' must produce a standalone tester APK, not a development client');
      assert.equal(effective.android?.gradleCommand, undefined, name + ' must not override APK output using a custom Gradle command');
      assert.equal(effective.channel, name === 'play-internal' ? 'banana-test-play-internal' : name === 'play-closed' ? 'banana-test-play-closed' : name === 'ios-testflight' ? 'banana-test-testflight' : 'banana-test-preview',
        name + ' must use the isolated Banana-Test update channel');
      assert.notEqual(effective.channel, profiles.production?.channel, name + ' must not inherit production update channel');
    }
    assert.ok(effective.autoSubmit === undefined || effective.autoSubmit === false, name + ' must not configure auto-submit in any form, including inherited settings');
    assert.ok(effective.env === undefined || (effective.env !== null && typeof effective.env === 'object' && !Array.isArray(effective.env)),
      name + ' must use an EAS env key-value object, not a string, array, or null');
    for (const [key, value] of Object.entries(effective.env ?? {})) {
      // Key-name checks alone miss credentials hidden under innocent-looking names.
      // Keep all Supabase connection material out of checked-in EAS profiles.
      // EAS env values should be scalars; reject nested values rather than
      // letting credentials evade string checks inside objects or arrays.
      assert.ok(['string', 'number', 'boolean'].includes(typeof value),
        name + ' must not embed nested env values');
      if (typeof value === 'string') {
        assert.doesNotMatch(value, /(?:https?:\/\/[a-z0-9-]+\.supabase\.co|postgres(?:ql)?:\/\/|sb_secret_|sb_publishable_)/i,
          name + ' must not embed Supabase endpoints or keys under alternate env names');
      }
      assert.doesNotMatch(key, /(?:SUPABASE|EXPO_PUBLIC_.*(?:URL|KEY)|DATABASE_URL)/i,
        name + ' must obtain backend endpoints and keys from reviewed EAS environments, not inline eas.json');
      if (['EXPO_PUBLIC_APPLE_AUTH_ENABLED', 'EXPO_PUBLIC_BANANA_GROWTH_METRICS', 'EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS'].includes(key)) {
        assert.equal(name, 'ios-testflight', 'Public feature flags must remain testflight only');
        assert.equal(value, 'true');
      }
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
    (c) => { c.build.preview.env = { EXPO_PUBLIC_APPLE_AUTH_ENABLED: 'true' }; },
    (c) => { c.build.production.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED = 'true'; },
    (c) => { c.build.preview.env = { EXPO_PUBLIC_BANANA_GROWTH_METRICS: 'true' }; },
    (c) => { c.build.production.env.EXPO_PUBLIC_BANANA_GROWTH_METRICS = 'true'; },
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

test('regression: Android staging cloud build requires explicit manual authorization and isolation gates', async () => {
  const workflow = await readFile(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^on:\s*\n\s*workflow_dispatch:/m, 'staging build must be manually triggered only');
  assert.doesNotMatch(workflow, /^\s*(?:push|pull_request|schedule|workflow_run):/m, 'staging build must not run automatically');
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  assert.match(workflow, /inputs\.confirm_build == 'BUILD-BANANA-TEST-APK'/);
  for (const required of [
    'APPROVED_BANANA_TEST_PROJECT_REF',
    'PRODUCTION_SUPABASE_URL',
    'APPROVED_EAS_PREVIEW_BUILD_SHA',
    'STAGING_SUPABASE_PUBLISHABLE_KEY',
    'Reject production Supabase URL in exported Android bundle',
    'Require approved Banana-Test URL in exported Android bundle',
    'Verify resolved Expo public config points to Banana-Test',
  ]) {
    assert.ok(workflow.includes(required), 'missing staging isolation gate: ' + required);
  }
  assert.match(workflow, /eas-cli@16.28.0 build --platform android --profile preview --non-interactive --clear-cache\s*$/m);
  assert.doesNotMatch(workflow, /--no-wait|--auto-submit|--profile production/, 'staging build must wait for completion and never publish');
});

test('regression: reject inline backend endpoints and public keys in any EAS build profile', () => {
  for (const name of Object.keys(eas.build)) {
    for (const key of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'DATABASE_URL']) {
      const altered = structuredClone(eas);
      altered.build[name].env = { [key]: 'fixture-only' };
      assert.throws(() => assertSafePreviewProfiles(altered), name + ' must reject ' + key);
    }
  }
});


test('regression: reject nonboolean and inherited auto-submit configurations', () => {
  for (const change of [
    (c) => { c.build.preview.autoSubmit = {}; },
    (c) => { c.build.production.autoSubmit = { android: true }; },
    (c) => { c.build.preview.autoSubmit = 'true'; },
    (c) => { c.build.preview.autoSubmit = 1; },
    (c) => { c.build.preview.autoSubmit = true; c.build.simulator.autoSubmit = false; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: reject Supabase URLs and keys hidden in harmless-looking EAS env names', () => {
  for (const name of Object.keys(eas.build)) {
    for (const value of [
      'https://example.supabase.co',
      'postgresql://fixture@localhost/db',
      'sb_secret_fixture-only',
      'sb_publishable_fixture-only',
    ]) {
      const altered = structuredClone(eas);
      altered.build[name].env = { CONFIG_VALUE: value };
      assert.throws(() => assertSafePreviewProfiles(altered), name + ' must reject hidden connection material');
    }
  }
});


test('regression: reject nested EAS env values that could conceal backend credentials', () => {
  for (const name of Object.keys(eas.build)) {
    for (const value of [
      { nested: 'https://example.supabase.co' },
      ['sb_secret_fixture-only'],
      { config: { url: 'postgresql://fixture@localhost/db' } },
      null,
    ]) {
      const altered = structuredClone(eas);
      altered.build[name].env = { CONFIG_VALUE: value };
      assert.throws(() => assertSafePreviewProfiles(altered), name + ' must reject nested env values');
    }
  }
});


test('regression: reject malformed EAS env containers in every build profile', () => {
  for (const name of Object.keys(eas.build)) {
    for (const env of [null, [], ['sb_secret_fixture'], 'SUPABASE_URL=https://example.supabase.co', 42, true]) {
      const altered = structuredClone(eas);
      altered.build[name].env = env;
      assert.throws(() => assertSafePreviewProfiles(altered), name + ' must reject malformed env containers');
    }
  }
});
