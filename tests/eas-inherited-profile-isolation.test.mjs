import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const eas = JSON.parse(await readFile(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

function effectiveProfile(name, profiles = eas.build, visited = new Set()) {
  assert.ok(!visited.has(name), 'Cyclic EAS profile inheritance: ' + name);
  const profile = profiles[name];
  assert.ok(profile, 'Missing EAS profile: ' + name);
  const next = new Set(visited);
  next.add(name);
  const parent = profile.extends ? effectiveProfile(profile.extends, profiles, next) : {};
  return {
    ...parent,
    ...profile,
    android: { ...parent.android, ...profile.android },
    ios: { ...parent.ios, ...profile.ios },
    env: { ...parent.env, ...profile.env },
  };
}

function assertSafeInternalProfile(profile) {
  assert.equal(profile.environment, 'preview', 'Internal build must use preview environment');
  assert.equal(profile.distribution, 'internal', 'Internal build must use internal distribution');
  assert.equal(profile.channel, 'banana-test-preview', 'Internal build must use isolated update channel');
  assert.equal(profile.android.buildType, 'apk', 'Internal Android build must be an APK');
  assert.notEqual(profile.autoSubmit, true, 'Internal build must never auto-submit');
  assert.ok(profile.autoIncrement === undefined || profile.autoIncrement === false,
    'Internal build must not increment remote app versions');
  assert.notEqual(profile.credentialsSource, 'local', 'Internal build must not use local signing credentials');
  assert.notEqual(profile.android.withoutCredentials, true, 'Tester APK must be signed for installation');
  assert.notEqual(profile.developmentClient, true, 'Tester APK must not require a development server');
  assert.equal(profile.android.gradleCommand, undefined, 'Tester APK must not override the Android Gradle build command');
  assert.equal(profile.android.applicationArchivePath, undefined, 'Tester APK must not override the Android artifact path');
  for (const [key, value] of Object.entries(profile.env)) {
    assert.doesNotMatch(key, /SERVICE_ROLE|SECRET|PRIVATE_KEY/i, 'Privileged environment key: ' + key);
    assert.doesNotMatch(key, /^(?:EXPO_PUBLIC_)?SUPABASE_(?:URL|ANON_KEY|PUBLISHABLE_KEY)$/i,
      'Supabase connection must come from verified remote EAS preview environment: ' + key);
    assert.doesNotMatch(String(value), /sb_secret_|service_role|\.supabase\.co/i,
      'Potential embedded credential or hardcoded Supabase URL: ' + key);
  }
  assert.equal(Object.keys(profile.env).length, 0,
    'Internal build must use only verified remote EAS preview environment variables');
}

test('every internal EAS profile remains isolated after inheritance is resolved', () => {
  for (const name of ['preview', 'simulator']) {
    assertSafeInternalProfile(effectiveProfile(name));
  }
});

test('inherited production settings are rejected, including environment and update channel', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.environment = 'production';
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /preview environment/);
  fixture.preview.environment = 'preview';
  fixture.preview.channel = 'production';
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /isolated update channel/);
});

test('privileged inherited EAS env values and automatic submission are rejected', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.env = { SUPABASE_SERVICE_ROLE_KEY: 'placeholder-not-a-real-secret' };
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /Privileged environment key/);
  delete fixture.preview.env;
  fixture.preview.autoSubmit = true;
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /never auto-submit/);
});

test('EAS profile inheritance cycles fail closed', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.extends = 'simulator';
  assert.throws(() => effectiveProfile('simulator', fixture), /Cyclic EAS profile inheritance/);
});


test('internal APK profiles reject development-client and custom Gradle overrides, including inherited values', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.developmentClient = true;
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /development server/);
  delete fixture.preview.developmentClient;
  fixture.preview.android.gradleCommand = ':app:assembleRelease';
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /Gradle build command/);
});


test('internal APK rejects inherited local signing credentials and unsigned builds', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.credentialsSource = 'local';
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /local signing credentials/);
  delete fixture.preview.credentialsSource;
  fixture.preview.android.withoutCredentials = true;
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /signed for installation/);
});


test('internal profiles reject embedded Supabase connection overrides even on custom domains', () => {
  for (const key of ['SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_URL', 'SUPABASE_ANON_KEY', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']) {
    const fixture = structuredClone(eas.build);
    fixture.preview.env = { [key]: 'https://staging.example.test' };
    assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)),
      /verified remote EAS preview environment/);
  }
});


test('internal profiles reject arbitrary inline env overrides that could bypass remote staging isolation', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.env = { EXPO_PUBLIC_API_BASE_URL: 'https://example.invalid' };
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)),
    /only verified remote EAS preview environment variables/);
});


test('internal APK rejects inherited custom artifact paths that could select the wrong binary', () => {
  const fixture = structuredClone(eas.build);
  fixture.preview.android.applicationArchivePath = 'android/app/build/outputs/apk/debug/*.apk';
  assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)), /Android artifact path/);
});

function assertSafeProductionProfile(profile) {
  assert.equal(profile.extends, undefined, 'Store build must never inherit another build profile');
  assert.equal(profile.environment, 'production', 'Store build must use production EAS environment');
  assert.equal(profile.channel, 'production', 'Store build must use production update channel');
  assert.equal(profile.android.buildType, 'app-bundle', 'Android store build must be an AAB');
  assert.notEqual(profile.distribution, 'internal', 'Store build must not use internal distribution');
  assert.notEqual(profile.developmentClient, true, 'Store build must not require a development server');
  assert.notEqual(profile.autoSubmit, true, 'Store build must not auto-submit without approval');
  assert.notEqual(profile.credentialsSource, 'local', 'Store build must not use local signing credentials');
  assert.notEqual(profile.android.withoutCredentials, true, 'Store Android bundle must be signed');
  assert.equal(profile.android.gradleCommand, undefined, 'Store build must not override the Gradle command');
  assert.equal(profile.android.applicationArchivePath, undefined, 'Store build must not override the artifact path');
  assert.notEqual(profile.ios.simulator, true, 'Store iOS build must target physical devices');
  assert.deepEqual(profile.env, { BANANA_PRODUCTION_TARGET: 'true' }, 'Store build must not embed inline environment variables except the mandatory non-secret interlock marker');
}

test('production EAS profile stays separate from staging and emits an Android App Bundle', () => {
  assertSafeProductionProfile(effectiveProfile('production'));
  const fixture = structuredClone(eas.build);
  fixture.production.extends = 'preview';
  assert.throws(() => assertSafeProductionProfile(effectiveProfile('production', fixture)), /must never inherit another build profile/);
  delete fixture.production.extends;
  fixture.production.android.buildType = 'apk';
  assert.throws(() => assertSafeProductionProfile(effectiveProfile('production', fixture)), /Android store build must be an AAB/);
  fixture.production.android.buildType = 'app-bundle';
  for (const env of [{}, { BANANA_PRODUCTION_TARGET: 'false' }, { BANANA_PRODUCTION_TARGET: 'true', EXPO_PUBLIC_API_BASE_URL: 'https://example.invalid' }]) {
    fixture.production.env = env;
    assert.throws(() => assertSafeProductionProfile(effectiveProfile('production', fixture)), /must not embed inline environment variables/);
  }
});


test('production profiles reject automatic submission, unsigned bundles, custom artifacts, and simulator builds', () => {
  const cases = [
    ['autoSubmit', true, /must not auto-submit/],
    ['credentialsSource', 'local', /local signing credentials/],
  ];
  for (const [key, value, error] of cases) {
    const fixture = structuredClone(eas.build);
    fixture.production[key] = value;
    assert.throws(() => assertSafeProductionProfile(effectiveProfile('production', fixture)), error);
  }
  for (const [key, value, error] of [
    ['withoutCredentials', true, /must be signed/],
    ['gradleCommand', ':app:assembleDebug', /Gradle command/],
    ['applicationArchivePath', 'outputs/debug/*.apk', /artifact path/],
  ]) {
    const fixture = structuredClone(eas.build);
    fixture.production.android[key] = value;
    assert.throws(() => assertSafeProductionProfile(effectiveProfile('production', fixture)), error);
  }
  const fixture = structuredClone(eas.build);
  fixture.production.ios.simulator = true;
  assert.throws(() => assertSafeProductionProfile(effectiveProfile('production', fixture)), /physical devices/);
});


test('internal iOS preview targets physical devices while simulator stays simulator-only', () => {
  assert.notEqual(effectiveProfile('preview').ios.simulator, true,
    'Preview distribution must produce an installable physical-device iOS build');
  assert.equal(effectiveProfile('simulator').ios.simulator, true,
    'Simulator profile must explicitly target the iOS simulator');
  const fixture = structuredClone(eas.build);
  fixture.preview.ios = { ...fixture.preview.ios, simulator: true };
  assert.throws(() => {
    assert.notEqual(effectiveProfile('preview', fixture).ios.simulator, true,
      'Preview distribution must produce an installable physical-device iOS build');
  }, /physical-device iOS build/);
});


test('internal profiles reject inherited remote app version increments', () => {
  for (const value of [true, 'version', 'buildNumber']) {
    const fixture = structuredClone(eas.build);
    fixture.preview.autoIncrement = value;
    assert.throws(() => assertSafeInternalProfile(effectiveProfile('simulator', fixture)),
      /must not increment remote app versions/);
  }
});
