import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

test('internal Android preview cannot inherit production EAS environment', () => {
  const preview = eas.build.preview;
  assert.equal(preview.distribution, 'internal');
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.android.buildType, 'apk');
  assert.notEqual(preview.extends, 'production');
  assert.notEqual(preview.environment, eas.build.production.environment);
});

test('production Android build is not a privately distributed test APK', () => {
  const production = eas.build.production;
  assert.equal(production.environment, 'production');
  assert.equal(production.android.buildType, 'app-bundle');
  assert.notEqual(production.distribution, 'internal');
});

test('EAS configuration does not embed Supabase credentials or project endpoints', () => {
  const raw = JSON.stringify(eas);
  assert.doesNotMatch(raw, /(?:SUPABASE|SERVICE_ROLE|EXPO_PUBLIC_SUPABASE|https?:\\/\\/[^" ]*supabase\\.co)/i);
});
