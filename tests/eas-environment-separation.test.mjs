import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

function resolveProfile(name, visited = new Set()) {
  assert.ok(Object.hasOwn(eas.build, name), `Unknown EAS profile: ${name}`);
  assert.ok(!visited.has(name), `Circular EAS profile inheritance: ${name}`);
  visited.add(name);
  const profile = eas.build[name];
  const parent = profile.extends ? resolveProfile(profile.extends, visited) : {};
  return {
    ...parent,
    ...profile,
    android: { ...(parent.android ?? {}), ...(profile.android ?? {}) },
    ios: { ...(parent.ios ?? {}), ...(profile.ios ?? {}) },
    env: { ...(parent.env ?? {}), ...(profile.env ?? {}) },
  };
}

test('internal Android preview cannot inherit production EAS environment', () => {
  const preview = resolveProfile('preview');
  const production = resolveProfile('production');
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.android.buildType, 'apk');
  assert.notEqual(preview.environment, production.environment);
  assert.equal(preview.channel, 'banana-test-preview', 'Internal APKs must use a dedicated staging OTA channel');
  assert.notEqual(preview.releaseChannel, 'production');
  assert.notEqual(preview.android.gradleCommand, ':app:bundleRelease');
});

test('production Android build is not a privately distributed test APK', () => {
  const production = resolveProfile('production');
  assert.equal(production.environment, 'production');
  assert.equal(production.android.buildType, 'app-bundle');
  assert.equal(production.channel, 'production', 'Store builds must use the production OTA channel');
  assert.notEqual(production.channel, resolveProfile('preview').channel);
  assert.notEqual(production.distribution, 'internal');
});

test('no EAS build profile embeds Supabase endpoints or credentials', () => {
  for (const name of Object.keys(eas.build)) {
    const profile = resolveProfile(name);
    const raw = JSON.stringify(profile);
    assert.doesNotMatch(raw, /SUPABASE|SERVICE_ROLE|EXPO_PUBLIC_SUPABASE/i, `Sensitive configuration in ${name}`);
  }
});

test('simulator profile remains an iOS simulator, not a production-distributed build', () => {
  const simulator = resolveProfile('simulator');
  assert.equal(simulator.environment, 'preview');
  assert.equal(simulator.distribution, 'internal');
  assert.equal(simulator.ios.simulator, true);
  assert.equal(simulator.channel, 'banana-test-preview', 'Simulator must inherit the staging OTA channel');
});
