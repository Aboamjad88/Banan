'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verify } = require('./verify-preview-profile.cjs');
const valid = () => ({ build: { preview: { distribution: 'internal', environment: 'preview', android: { buildType: 'apk' }, channel: 'banana-test-preview' }, production: { environment: 'production', channel: 'production' } } });
test('accepts isolated static preview configuration', () => assert.equal(verify(valid()), true));
for (const [name, mutate] of [
  ['production EAS environment', c => c.build.preview.environment = 'production'],
  ['production update channel', c => c.build.preview.channel = 'production'],
  ['app bundle instead of APK', c => c.build.preview.android.buildType = 'app-bundle'],
  ['public distribution', c => c.build.preview.distribution = 'store'],
  ['missing production profile', c => delete c.build.production],
  ['inherited production profile', c => c.build.preview.extends = 'production'],
  ['automatic submission', c => c.build.preview.autoSubmit = true],
  ['Supabase URL override', c => c.build.preview.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co' }],
  ['Supabase publishable key override', c => c.build.preview.env = { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'unapproved' }],
  ['service-role override', c => c.build.preview.env = { SERVICE_ROLE_KEY: 'unsafe' }],
]) test(`rejects ${name}`, () => { const c = valid(); mutate(c); assert.throws(() => verify(c)); });
