import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

test('friend-testing Android preview is private APK and isolated from production release configuration', () => {
  const preview = eas.build?.preview;
  const production = eas.build?.production;
  assert.ok(preview, 'preview build profile must exist');
  assert.ok(production, 'production build profile must exist');
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.android?.buildType, 'apk');
  assert.equal(preview.channel, 'banana-test-preview');
  assert.notEqual(preview.environment, production.environment);
  assert.notEqual(preview.channel, production.channel);
  assert.equal(production.android?.buildType, 'app-bundle');
  assert.equal(production.environment, 'production');
  assert.equal(production.channel, 'production');
});

test('preview configuration does not embed environment credentials or override staging URL', () => {
  const preview = eas.build.preview;
  assert.equal(preview.env, undefined, 'do not inline secrets or Supabase URLs in eas.json');
  assert.equal(preview.extends, undefined, 'preview must not inherit an unknown or production profile');
  assert.equal(preview.autoSubmit, undefined, 'preview must never auto-submit');
});

test('EAS profiles cannot contain embedded Supabase endpoints or credential-like values', () => {
  const forbiddenKeys = /(?:SUPABASE|SERVICE_ROLE|SECRET|TOKEN|PASSWORD|API_KEY|EXPO_PUBLIC_)/i;
  const forbiddenValues = /(?:supabase\\.co|sb_secret_|eyJ[A-Za-z0-9_-]{20,})/i;
  const inspect = (value, location) => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => inspect(entry, `${location}[${index}]`));
    } else if (value !== null && typeof value === 'object') {
      for (const [key, entry] of Object.entries(value)) {
        // Owner-approved public boolean; never allow it elsewhere or any credential-like value.
        if (['EXPO_PUBLIC_APPLE_AUTH_ENABLED', 'EXPO_PUBLIC_BANANA_GROWTH_METRICS'].includes(key) && location === 'build.ios-testflight.env') {
          assert.equal(entry, 'true');
        } else {
          assert.doesNotMatch(key, forbiddenKeys, `credential-like EAS field at ${location}`);
        }
        inspect(entry, `${location}.${key}`);
      }
    } else if (typeof value === 'string') {
      assert.doesNotMatch(value, forbiddenValues, `hardcoded Supabase endpoint or credential at ${location}`);
    }
  };
  inspect(eas.build, 'build');
});
