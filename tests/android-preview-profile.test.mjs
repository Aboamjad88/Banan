// Run from the repository root: node --test tests/android-preview-profile.test.mjs
// Static fail-closed checks; effective EAS environment still needs independent verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const profiles = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8')).build;
const resolve = (name, seen = new Set()) => {
  assert.ok(!seen.has(name), 'cyclic EAS profile inheritance');
  assert.ok(Object.hasOwn(profiles, name), 'unknown EAS profile');
  const profile = profiles[name];
  if (!profile.extends) return profile;
  const parent = resolve(profile.extends, new Set([...seen, name]));
  return {
    ...parent, ...profile,
    android: { ...parent.android, ...profile.android },
    ios: { ...parent.ios, ...profile.ios },
    env: { ...parent.env, ...profile.env },
  };
};

const assertSafePreview = (name) => {
  const p = resolve(name);
  assert.equal(p.distribution, 'internal');
  assert.equal(p.environment, 'preview');
  assert.equal(p.android?.buildType, 'apk');
  assert.equal(p.channel, 'banana-test-preview');
  assert.notEqual(p.channel, resolve('production').channel);
  assert.equal(p.autoSubmit ?? false, false);
  assert.doesNotMatch(JSON.stringify(p).toLowerCase(), /service[_-]?role|supabase[_-]?secret|production\.supabase/);
  for (const key of Object.keys(p.env ?? {})) {
    assert.doesNotMatch(key, /supabase|service.?role|secret|token|password|api.?key/i,
      `embedded credential/config variable in ${name}: ${key}`);
  }
};

test('preview is internal, APK-only, and on a staging update channel', () => assertSafePreview('preview'));
test('simulator inheritance does not weaken Android preview safeguards', () => assertSafePreview('simulator'));
test('inherited environment variables are checked instead of silently discarded', () => {
  const original = profiles.preview.env;
  try {
    profiles.preview.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://example.invalid' };
    assert.throws(() => assertSafePreview('simulator'), /embedded credential\/config variable/);
  } finally {
    if (original === undefined) delete profiles.preview.env;
    else profiles.preview.env = original;
  }
});
test('child environment variables are checked alongside inherited variables', () => {
  const original = profiles.simulator.env;
  try {
    profiles.simulator.env = { SERVICE_ROLE_KEY: 'not-a-real-key' };
    assert.throws(() => assertSafePreview('simulator'));
  } finally {
    if (original === undefined) delete profiles.simulator.env;
    else profiles.simulator.env = original;
  }
});

test('preview fails closed if a profile is redirected to production or automatic submission', () => {
  const original = profiles.preview;
  const mutations = [
    { environment: 'production' },
    { distribution: 'store' },
    { channel: 'production' },
    { autoSubmit: true },
    { android: { ...original.android, buildType: 'app-bundle' } },
  ];
  try {
    for (const mutation of mutations) {
      profiles.preview = { ...original, ...mutation };
      assert.throws(() => assertSafePreview('preview'),
        undefined, `unsafe preview override unexpectedly passed: ${JSON.stringify(mutation)}`);
      assert.throws(() => assertSafePreview('simulator'),
        undefined, `unsafe inherited override unexpectedly passed: ${JSON.stringify(mutation)}`);
    }
  } finally {
    profiles.preview = original;
  }
});
