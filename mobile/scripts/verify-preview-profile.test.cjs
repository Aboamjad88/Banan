'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verify } = require('./verify-preview-profile.cjs');
const valid = () => ({ build: { preview: { distribution: 'internal', environment: 'preview', android: { buildType: 'apk' }, channel: 'banana-test-preview', autoIncrement: false }, production: { environment: 'production', channel: 'production', android: { buildType: 'app-bundle' } } } });
test('accepts isolated static preview configuration', () => assert.equal(verify(valid()), true));
for (const [name, mutate] of [
  ['production EAS environment', c => c.build.preview.environment = 'production'],
  ['production update channel', c => c.build.preview.channel = 'production'],
  ['app bundle instead of APK', c => c.build.preview.android.buildType = 'app-bundle'],
  ['public distribution', c => c.build.preview.distribution = 'store'],
  ['missing production profile', c => delete c.build.production],
  ['missing production update channel', c => delete c.build.production.channel],
  ['incorrect production update channel', c => c.build.production.channel = 'banana-test-preview'],
  ['missing production Android artifact type', c => delete c.build.production.android],
  ['production APK instead of app bundle', c => c.build.production.android.buildType = 'apk'],
  ['inherited production profile', c => c.build.preview.extends = 'production'],
  ['automatic submission', c => c.build.preview.autoSubmit = true],
  ['automatic version increment', c => c.build.preview.autoIncrement = true],
  ['missing explicit version guard', c => delete c.build.preview.autoIncrement],
  ['development client', c => c.build.preview.developmentClient = true],
  ['string development client flag', c => c.build.preview.developmentClient = 'false'],
  ['numeric development client flag', c => c.build.preview.developmentClient = 0],
  ['string autoSubmit flag', c => c.build.preview.autoSubmit = 'false'],
  ['numeric autoSubmit flag', c => c.build.preview.autoSubmit = 0],
  ['production profile inheritance', c => c.build.production.extends = 'preview'],
  ['production automatic submission', c => c.build.production.autoSubmit = true],
  ['production malformed autoSubmit', c => c.build.production.autoSubmit = 'false'],
  ['production embedded credentials', c => c.build.production.env = { SERVICE_ROLE_KEY: 'unsafe' }],
  ['production malformed env', c => c.build.production.env = null],
  ['iOS simulator-only preview', c => c.build.preview.ios = { simulator: true }],
  ['iOS malformed simulator flag', c => c.build.preview.ios = { simulator: 'false' }],
  ['custom Gradle command', c => c.build.preview.android.gradleCommand = ':app:bundleRelease'],
  ['arbitrary inline environment', c => c.build.preview.env = { FEATURE_FLAG: 'unsafe' }],
  ['Android-specific inline environment override', c => c.build.preview.android.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://production.supabase.co' }],
  ['Android-specific malformed environment override', c => c.build.preview.android.env = null],
  ['iOS-specific inline environment override', c => c.build.preview.ios = { env: { EXPO_PUBLIC_API_URL: 'https://production.example' } }],
  ['iOS-specific malformed environment override', c => c.build.preview.ios = { env: [] }],
  ['malformed inline environment', c => c.build.preview.env = 'unexpected'],
  ['null inline environment', c => c.build.preview.env = null],
  ['false inline environment', c => c.build.preview.env = false],
  ['zero inline environment', c => c.build.preview.env = 0],
  ['empty string inline environment', c => c.build.preview.env = ''],
  ['array inline environment', c => c.build.preview.env = []],
  ['Supabase URL override', c => c.build.preview.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co' }],
  ['Supabase publishable key override', c => c.build.preview.env = { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'unapproved' }],
  ['service-role override', c => c.build.preview.env = { SERVICE_ROLE_KEY: 'unsafe' }],
]) test(`rejects ${name}`, () => { const c = valid(); mutate(c); assert.throws(() => verify(c)); });

test('accepts explicit false for safe preview boolean flags', () => {
  const c = valid();
  c.build.preview.autoSubmit = false;
  c.build.preview.developmentClient = false;
  assert.equal(verify(c), true);
});

test('accepts explicit safe production and iOS flags', () => {
  const c = valid();
  c.build.production.autoSubmit = false;
  c.build.production.env = {};
  c.build.preview.ios = { simulator: false };
  assert.equal(verify(c), true);
});
