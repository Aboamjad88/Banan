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
  return profile.extends
    ? { ...resolve(profile.extends, new Set([...seen, name])), ...profile, android: { ...resolve(profile.extends, new Set([...seen, name])).android, ...profile.android } }
    : profile;
};

test('preview is internal, APK-only, and on a staging update channel', () => {
  const p = resolve('preview');
  assert.equal(p.distribution, 'internal');
  assert.equal(p.environment, 'preview');
  assert.equal(p.android?.buildType, 'apk');
  assert.equal(p.channel, 'banana-test-preview');
  assert.notEqual(p.channel, resolve('production').channel);
});

test('simulator inheritance does not weaken Android preview safeguards', () => {
  const p = resolve('simulator');
  assert.equal(p.distribution, 'internal');
  assert.equal(p.environment, 'preview');
  assert.equal(p.android?.buildType, 'apk');
  assert.equal(p.channel, 'banana-test-preview');
});

test('preview profiles cannot embed production or privileged Supabase credentials', () => {
  for (const name of ['preview', 'simulator']) {
    const p = resolve(name);
    const serialized = JSON.stringify(p).toLowerCase();
    assert.doesNotMatch(serialized, /service[_-]?role|supabase[_-]?secret|production\.supabase/);
    assert.equal(p.autoSubmit ?? false, false);
    // EAS preview secrets must come from the independently verified remote
    // Banana-Test environment, never from a committed profile or inheritance.
    const env = p.env ?? {};
    for (const key of Object.keys(env)) {
      assert.doesNotMatch(key, /supabase|service.?role|secret|token|password|api.?key/i,
        `embedded credential/config variable in ${name}: ${key}`);
    }
    assert.equal(p.env?.EXPO_PUBLIC_SUPABASE_URL, undefined,
      'EAS effective preview environment must be independently approved, not hard-coded');
  }
});
