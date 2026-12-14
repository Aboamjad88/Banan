import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePreviewConfig, validateStagingUrl } from './verify-banana-test-preview.mjs';

const ref = 'abcdefghijklmnopqrst';
const app = { expo: { android: { package: 'com.example.test' }, ios: { bundleIdentifier: 'com.example.test' } } };
const eas = { build: { preview: { environment: 'preview', distribution: 'internal', android: { buildType: 'apk' }, autoIncrement: false, channel: 'banana-test-preview' }, production: { environment: 'production', channel: 'production', android: { buildType: 'app-bundle' } } } };

test('accepts isolated local preview configuration', () => {
  assert.deepEqual(validatePreviewConfig(eas, app), []);
  assert.deepEqual(validateStagingUrl(`https://${ref}.supabase.co`, ref, 'zzzzzzzzzzzzzzzzzzzz'), []);
});

test('rejects production channel and inline environment override', () => {
  const bad = structuredClone(eas);
  bad.build.preview.channel = 'production';
  bad.build.preview.env = { EXPO_PUBLIC_API_BASE_URL: 'https://example.org' };
  assert.ok(validatePreviewConfig(bad, app).length >= 2);
});

test('rejects accidental production, malformed URL and mismatched project', () => {
  assert.ok(validateStagingUrl(`https://${ref}.supabase.co`, ref, ref).length);
  assert.ok(validateStagingUrl('http://abcdefghijklmnopqrst.supabase.co', ref).length);
  assert.ok(validateStagingUrl('https://otherproject.supabase.co', ref).length);
  assert.ok(validateStagingUrl(`https://${ref}.supabase.co/path`, ref).length);
  assert.ok(validateStagingUrl(`https://${ref}.supabase.co?key=secret`, ref).length);
  assert.ok(validateStagingUrl(`https://${ref}.supabase.co`, '').length);
});

test('fails closed when preview channel or production isolation config is missing', () => {
  const noPreviewChannel = structuredClone(eas);
  delete noPreviewChannel.build.preview.channel;
  assert.ok(validatePreviewConfig(noPreviewChannel, app).some(error => error.includes('Preview channel')));

  const noProduction = structuredClone(eas);
  delete noProduction.build.production;
  assert.ok(validatePreviewConfig(noProduction, app).some(error => error.includes('Production must')));

  const noProductionChannel = structuredClone(eas);
  delete noProductionChannel.build.production.channel;
  assert.ok(validatePreviewConfig(noProductionChannel, app).some(error => error.includes('Production must')));

  const wrongProductionEnvironment = structuredClone(eas);
  wrongProductionEnvironment.build.production.environment = 'preview2';
  assert.ok(validatePreviewConfig(wrongProductionEnvironment, app).some(error => error.includes('Production must')));
});

test('rejects Android Gradle overrides and development-client preview builds', () => {
  const gradleOverride = structuredClone(eas);
  gradleOverride.build.preview.android.gradleCommand = ':app:bundleRelease';
  assert.ok(validatePreviewConfig(gradleOverride, app).some(error => error.includes('Gradle command')));

  const emptyGradleOverride = structuredClone(eas);
  emptyGradleOverride.build.preview.android.gradleCommand = '';
  assert.ok(validatePreviewConfig(emptyGradleOverride, app).some(error => error.includes('Gradle command')));

  const developmentClient = structuredClone(eas);
  developmentClient.build.preview.developmentClient = true;
  assert.ok(validatePreviewConfig(developmentClient, app).some(error => error.includes('development-client')));
});


test('requires an independently supplied valid production project reference', () => {
  const url = `https://${ref}.supabase.co`;
  for (const productionRef of [undefined, null, '', 'short', 'ABCDEFGHIJKLMNOPQRST', 'abcdefghijklmnopqrs-']) {
    assert.ok(validateStagingUrl(url, ref, productionRef).some(error => error.includes('production project ref required')));
  }
  assert.deepEqual(validateStagingUrl(url, ref, 'zzzzzzzzzzzzzzzzzzzz'), []);
  assert.ok(validateStagingUrl(url, ref, ref).some(error => error.includes('must differ')));
});


test('rejects inherited preview profiles and unexpected update channels', () => {
  for (const parent of ['production', 'simulator', 'other']) {
    const inherited = structuredClone(eas);
    inherited.build.preview.extends = parent;
    assert.ok(validatePreviewConfig(inherited, app).some(error => error.includes('must not inherit')));
  }
  for (const channel of ['production', 'other-preview', '', null]) {
    const wrongChannel = structuredClone(eas);
    wrongChannel.build.preview.channel = channel;
    assert.ok(validatePreviewConfig(wrongChannel, app).some(error => error.includes('dedicated banana-test-preview')));
  }
  assert.deepEqual(validatePreviewConfig(eas, app), []);
});

test('rejects malformed preview env values even when no keys are enumerable', () => {
  for (const env of [null, '', 'unexpected', [], ['unsafe'], 0, false]) {
    const bad = structuredClone(eas);
    bad.build.preview.env = env;
    assert.ok(validatePreviewConfig(bad, app).some(error => error.includes('malformed environment')), `accepted env: ${JSON.stringify(env)}`);
  }
  const empty = structuredClone(eas);
  empty.build.preview.env = {};
  assert.deepEqual(validatePreviewConfig(empty, app), []);
});

test('rejects malformed preview boolean flags and unsafe production profiles', () => {
  for (const [field, value] of [
    ['developmentClient', 'false'],
    ['developmentClient', 0],
    ['autoSubmit', 'false'],
    ['autoSubmit', 0],
    ['autoSubmit', true],
  ]) {
    const bad = structuredClone(eas);
    bad.build.preview[field] = value;
    assert.ok(validatePreviewConfig(bad, app).some(error => error.includes(field === 'developmentClient' ? 'development-client' : 'autoSubmit')), `accepted ${field}=${JSON.stringify(value)}`);
  }
  const allowed = structuredClone(eas);
  allowed.build.preview.developmentClient = false;
  allowed.build.preview.autoSubmit = false;
  assert.deepEqual(validatePreviewConfig(allowed, app), []);

  for (const mutation of [
    c => { c.build.production.extends = 'preview'; },
    c => { c.build.production.android.buildType = 'apk'; },
    c => { delete c.build.production.android; },
    c => { c.build.production.channel = 'other'; },
  ]) {
    const bad = structuredClone(eas);
    mutation(bad);
    assert.ok(validatePreviewConfig(bad, app).length > 0);
  }
});

test('rejects simulator-only iOS preview while allowing device builds', () => {
  const simulator = structuredClone(eas);
  simulator.build.preview.ios = { simulator: true };
  assert.ok(validatePreviewConfig(simulator, app).some(error => error.includes('physical devices')));

  const device = structuredClone(eas);
  device.build.preview.ios = { simulator: false };
  assert.deepEqual(validatePreviewConfig(device, app), []);
});


test('fails closed on nonboolean iOS simulator flags in preview', () => {
  for (const value of ['true', 'false', 1, 0, null, {}, []]) {
    const malformed = structuredClone(eas);
    malformed.build.preview.ios = { simulator: value };
    assert.ok(validatePreviewConfig(malformed, app).some(error => error.includes('physical devices')), `accepted simulator=${JSON.stringify(value)}`);
  }
  const omitted = structuredClone(eas);
  omitted.build.preview.ios = {};
  assert.deepEqual(validatePreviewConfig(omitted, app), []);
});


test('production profile cannot silently auto-submit or embed credentials', () => {
  for (const value of [true, 'false', 0, null, 'true']) {
    const bad = structuredClone(eas);
    bad.build.production.autoSubmit = value;
    assert.ok(validatePreviewConfig(bad, app).some(error => error.includes('Production autoSubmit')), `accepted autoSubmit=${JSON.stringify(value)}`);
  }
  for (const value of [{ EXPO_PUBLIC_SUPABASE_URL: 'https://example.org' }, null, [], 'secret', 0]) {
    const bad = structuredClone(eas);
    bad.build.production.env = value;
    assert.ok(validatePreviewConfig(bad, app).some(error => error.includes('Production must not contain inline')), `accepted production env=${JSON.stringify(value)}`);
  }
  const safe = structuredClone(eas);
  safe.build.production.autoSubmit = false;
  safe.build.production.env = {};
  assert.deepEqual(validatePreviewConfig(safe, app), []);
});

test('simulator profile cannot escape Banana-Test isolation', () => {
  const baseline = structuredClone(eas);
  baseline.build.simulator = { extends: 'preview', ios: { simulator: true } };
  assert.deepEqual(validatePreviewConfig(baseline, app), []);
  const mutations = [
    s => { s.build.simulator.extends = 'production'; },
    s => { s.build.simulator.environment = 'production'; },
    s => { s.build.simulator.channel = 'production'; },
    s => { s.build.simulator.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://example.org' }; },
    s => { s.build.simulator.autoSubmit = true; },
    s => { s.build.simulator.android = { gradleCommand: ':app:bundleRelease' }; },
    s => { s.build.simulator = null; },
  ];
  for (const mutate of mutations) {
    const config = structuredClone(baseline);
    mutate(config);
    assert.notDeepEqual(validatePreviewConfig(config, app), []);
  }
});


test('simulator rejects unsafe build overrides and requires simulator target', () => {
  const baseline = structuredClone(eas);
  baseline.build.simulator = { extends: 'preview', ios: { simulator: true } };
  assert.deepEqual(validatePreviewConfig(baseline, app), []);
  for (const mutate of [
    s => { s.build.simulator.autoIncrement = true; },
    s => { s.build.simulator.autoIncrement = 'false'; },
    s => { s.build.simulator.developmentClient = true; },
    s => { s.build.simulator.developmentClient = 'false'; },
    s => { s.build.simulator.distribution = 'store'; },
    s => { s.build.simulator.android = { buildType: 'app-bundle' }; },
    s => { s.build.simulator.ios = { simulator: false }; },
    s => { s.build.simulator.ios = {}; },
  ]) {
    const config = structuredClone(baseline);
    mutate(config);
    assert.notDeepEqual(validatePreviewConfig(config, app), []);
  }
  const safe = structuredClone(baseline);
  safe.build.simulator.autoIncrement = false;
  safe.build.simulator.developmentClient = false;
  safe.build.simulator.distribution = 'internal';
  safe.build.simulator.android = { buildType: 'apk' };
  assert.deepEqual(validatePreviewConfig(safe, app), []);
});


test('preview and simulator cannot select local signing credentials', () => {
  const preview = structuredClone(eas);
  preview.build.preview.credentialsSource = 'local';
  assert.ok(validatePreviewConfig(preview, app).some(error => error.includes('Preview credentialsSource')));

  const simulator = structuredClone(eas);
  simulator.build.simulator = { extends: 'preview', ios: { simulator: true }, credentialsSource: 'local' };
  assert.ok(validatePreviewConfig(simulator, app).some(error => error.includes('Simulator credentialsSource')));

  const remote = structuredClone(eas);
  remote.build.preview.credentialsSource = 'remote';
  remote.build.simulator = { extends: 'preview', ios: { simulator: true }, credentialsSource: 'remote' };
  assert.deepEqual(validatePreviewConfig(remote, app), []);
});

test('rejects platform-specific inline EAS environment overrides', () => {
  for (const [platform, env] of [
    ['android', { EXPO_PUBLIC_SUPABASE_URL: 'https://wrong.supabase.co' }],
    ['android', null],
    ['ios', { EXPO_PUBLIC_API_URL: 'https://wrong.example' }],
    ['ios', []],
  ]) {
    const config = structuredClone(eas);
    config.build.preview[platform] ??= {};
    config.build.preview[platform].env = env;
    assert.ok(validatePreviewConfig(config, app).some(error => error.includes(`Preview ${platform} must not contain inline`)));
  }
  const safe = structuredClone(eas);
  safe.build.preview.android.env = {};
  safe.build.preview.ios = { env: {} };
  assert.deepEqual(validatePreviewConfig(safe, app), []);
});

test('simulator and production platform settings cannot override their selected environments', () => {
  for (const profile of ['simulator', 'production']) {
    for (const platform of ['ios', 'android']) {
      const config = structuredClone(eas);
      config.build.simulator = { extends: 'preview', ios: { simulator: true } };
      const settings = config.build[profile][platform] ??= {};
      settings.env = {};
      assert.deepEqual(validatePreviewConfig(config, app), []);
      for (const value of [null, [], false, 'wrong', { EXPO_PUBLIC_SUPABASE_URL: 'https://wrong.example' }]) {
        settings.env = value;
        assert.equal(validatePreviewConfig(config, app).length, 1);
      }
    }
  }
});
