import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const configure = require('../mobile/app.config.js');
const config = require('../mobile/app.json').expo;
const eas = require('../mobile/eas.json');
const { verifyPlayClosed } = require('../mobile/scripts/verify-play-closed.cjs');
const sha = 'a'.repeat(40);
const fixture = {
  EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'play-closed', EAS_BUILD_PLATFORM: 'android',
  EAS_BUILD_GIT_COMMIT_HASH: sha, EAS_BUILD_PROJECT_ID: config.extra.eas.projectId,
  BANANA_PLAY_CLOSED_TARGET: 'true', BANANA_PLAY_CLOSED_APPROVED_SHA: sha,
  BANANA_PLAY_CLOSED_ZERO_COST_CONFIRMED: 'true',
  EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture'
};
function withEnv(env, fn) {
  const previous = process.env;
  try { process.env = env; return fn(); } finally { process.env = previous; }
}
function resolve(env, cfg = config) {
  return withEnv(env, () => configure({config: cfg}));
}
test('closed test emits AAB using registered package with separate test scheme and staging iOS identity', () => {
  assert.equal(verifyPlayClosed(eas), true);
  const app = resolve(fixture);
  assert.equal(app.android.package, 'com.bananamarketplace.app');
  assert.equal(app.android.allowBackup, false);
  assert.equal(app.name, 'Banana Test');
  assert.equal(app.scheme, 'bananamarket-test');
  assert.equal(app.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
});
for (const [key,value] of Object.entries({
  EAS_BUILD_PROFILE: 'preview', EAS_BUILD_PLATFORM: 'ios', EAS_BUILD_PROJECT_ID: 'other',
  EAS_BUILD_GIT_COMMIT_HASH: 'b'.repeat(40),
  BANANA_PLAY_CLOSED_TARGET: '',
  BANANA_PLAY_CLOSED_APPROVED_SHA: '', BANANA_PLAY_CLOSED_ZERO_COST_CONFIRMED: '',
  BANANA_PRODUCTION_TARGET: 'true', BANANA_TESTFLIGHT_TARGET: 'true',
  BANANA_PLAY_INTERNAL_TARGET: 'true', BANANA_IOS_PRODUCTION_PREFLIGHT: 'true',
  EXPO_PUBLIC_PHONE_AUTH_ENABLED: 'true', EXPO_PUBLIC_APPLE_AUTH_ENABLED: 'true',
  EXPO_PUBLIC_BANANA_GROWTH_METRICS: 'true', EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS: 'true',
  EXPO_PUBLIC_SUPABASE_URL: 'https://other.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fixture'
})) {
  test('closed test rejects invalid '+key, () => {
    assert.throws(() => resolve({...fixture, [key]:value}));
  });
}
test('closed profile cannot use another app identity', () => {
  assert.throws(() => resolve(fixture, {...config, android:{...config.android,package:'com.other.app'}}));
});
test('ordinary APKs and original Play internal profile retain staging package', () => {
  const preview = { EAS_BUILD_PROFILE:'preview', EXPO_PUBLIC_SUPABASE_URL: fixture.EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:fixture.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
  assert.equal(resolve(preview).android.package,'com.bananamarketplace.app.staging');
  assert.equal(resolve({...preview,EAS_BUILD:'true',EAS_BUILD_PROFILE:'play-internal',EAS_BUILD_PLATFORM:'android',EAS_BUILD_GIT_COMMIT_HASH:sha,BANANA_PLAY_INTERNAL_TARGET:'true',BANANA_PLAY_INTERNAL_APPROVED_SHA:sha,BANANA_PLAY_INTERNAL_ZERO_COST_CONFIRMED:'true'}).android.package,'com.bananamarketplace.app.staging');
});
test('closed profile verifier rejects production inheritance, APKs, submit, version increment and arbitrary settings', () => {
  for (const mutate of [
    p=>p.extends='production', p=>p.channel='production',
    p=>p.android.buildType='apk', p=>p.autoSubmit=true, p=>p.autoIncrement=true,
    p=>p.android.withoutCredentials=true, p=>p.env.EXTRA='wrong'
  ]) {
    const c=structuredClone(eas); mutate(c.build['play-closed']);
    assert.throws(()=>verifyPlayClosed(c));
  }
});

test('paid closed test requires explicit exact-hash USD1 authorization, never fakes zero cost', () => {
  const env = {...fixture};
  delete env.BANANA_PLAY_CLOSED_APPROVED_SHA;
  delete env.BANANA_PLAY_CLOSED_ZERO_COST_CONFIRMED;
  assert.equal(resolve({...env, BANANA_PLAY_CLOSED_PAID_APPROVAL: sha + ':USD1'}).android.package, 'com.bananamarketplace.app');
  for (const approval of ['', sha + ':USD2', 'b'.repeat(40) + ':USD1']) {
    assert.throws(() => resolve({...env, BANANA_PLAY_CLOSED_PAID_APPROVAL: approval}));
  }
  assert.throws(() => resolve({...fixture, BANANA_PLAY_CLOSED_PAID_APPROVAL: sha + ':USD1'}));
  assert.throws(() => resolve({...env, BANANA_PLAY_CLOSED_PAID_APPROVAL: sha + ':USD1', EAS_BUILD_PLATFORM: 'ios'}));
  assert.throws(() => resolve({...env, BANANA_PLAY_CLOSED_PAID_APPROVAL: sha + ':USD1', EXPO_PUBLIC_SUPABASE_URL: 'https://other.supabase.co'}));
  const wrong = structuredClone(eas); wrong.build['play-closed'].android.resourceClass = 'large';
  assert.throws(() => verifyPlayClosed(wrong));
});
