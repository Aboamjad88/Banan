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
]) test(`rejects ${name}`, () => { const c = valid(); mutate(c); assert.throws(() => verify(c)); });
