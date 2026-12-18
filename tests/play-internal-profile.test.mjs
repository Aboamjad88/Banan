import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const eas = require('../mobile/eas.json');
const { verifyPlayInternal } = require('../mobile/scripts/verify-play-internal.cjs');
const configure = require('../mobile/app.config.js');
const { verifyAuthorization } = require('../mobile/config/play-internal-authorization.cjs');
const staging = 'https://cfusfmmlvifkfjymhexo.supabase.co';

test('Play profile inherits isolated staging and emits an AAB without auto-submit', () => {
  assert.equal(verifyPlayInternal(eas), true);
});
test('Play staging rejects profile overrides and production inheritance', () => {
  for (const mutate of [
    p => { p.extends = 'production'; }, p => { p.channel = 'production'; },
    p => { p.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://example.org' }; },
    p => { p.android.gradleCommand = ':app:bundleRelease'; },
    p => { p.autoSubmit = true; }, p => { p.autoIncrement = true; },
    p => { p.android.buildType = 'apk'; }, p => { p.android.env = {}; },
  ]) {
    const changed = structuredClone(eas);
    mutate(changed.build['play-internal']);
    assert.throws(() => verifyPlayInternal(changed));
  }
});
test('Play profile requires the Banana-Test URL and publishable key', () => {
  const saved = { ...process.env };
  try {
    process.env.EAS_BUILD_PROFILE = 'play-internal';
    process.env.EAS_BUILD = 'true';
    process.env.EAS_BUILD_PLATFORM = 'android';
    process.env.EAS_BUILD_GIT_COMMIT_HASH = 'a'.repeat(40);
    process.env.BANANA_PLAY_INTERNAL_APPROVED_SHA = 'a'.repeat(40);
    process.env.BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED = 'true';
    delete process.env.EXPO_PUBLIC_PHONE_AUTH_ENABLED;
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://production.example';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_offline_validation';
    assert.throws(() => configure({ config: {} }), /Banana-Test/);
    process.env.EXPO_PUBLIC_SUPABASE_URL = staging;
    assert.equal(configure({ config: {} }).android.package, 'com.bananamarketplace.app.staging');
  } finally {
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
  }
});

test('Play build authorization rejects missing cost confirmation, wrong SHA and dirty source', () => {
  const sha = 'a'.repeat(40);
  const env = { BANANA_PLAY_INTERNAL_APPROVED_SHA: sha, BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED: 'true' };
  assert.doesNotThrow(() => verifyAuthorization(env, sha, true));
  for (const [settings, actual, clean] of [
    [{ ...env, BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED: '' }, sha, true],
    [env, 'b'.repeat(40), true], [env, sha, false], [env, undefined, true],
  ]) assert.throws(() => verifyAuthorization(settings, actual, clean), /exact approved SHA/);
});

test('Play profile rejects iOS build workers even with matching authorization', () => {
  const { authorizePlayInternal } = require('../mobile/config/play-internal-authorization.cjs');
  const sha = 'a'.repeat(40);
  assert.throws(() => authorizePlayInternal({
    EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'ios', EAS_BUILD_GIT_COMMIT_HASH: sha,
    BANANA_PLAY_INTERNAL_APPROVED_SHA: sha, BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED: 'true',
  }, '.'), /Android only/);
});
