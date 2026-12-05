import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const eas = JSON.parse(await readFile(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

function assertSafePreviewProfiles(config) {
  const profiles = config.build ?? {};
  assert.ok(profiles.preview, 'preview profile must exist');
  assert.equal(profiles.preview.environment, 'preview');
  assert.equal(profiles.preview.distribution, 'internal');
  assert.equal(profiles.preview.android?.buildType, 'apk');
  assert.notEqual(profiles.preview.channel, profiles.production?.channel);
  for (const [name, profile] of Object.entries(profiles)) {
    if (name !== 'production') {
      assert.notEqual(profile.environment, 'production', name + ' must not select production EAS environment');
      assert.notEqual(profile.channel, 'production', name + ' must not select production update channel');
      assert.notEqual(profile.extends, 'production', name + ' must not inherit production settings');
    }
    assert.notEqual(profile.autoSubmit, true, name + ' must never auto-submit');
    for (const key of Object.keys(profile.env ?? {})) {
      assert.doesNotMatch(key, /(?:SECRET|SERVICE_ROLE|TOKEN|PASSWORD|PRIVATE_KEY)/i,
        name + ' must not embed sensitive credentials in eas.json');
    }
  }
}

test('all EAS preview-derived profiles remain separate from production and omit inline secrets', () => {
  assertSafePreviewProfiles(eas);
});

test('regression: fail on preview production channel or environment', () => {
  for (const field of ['channel', 'environment']) {
    const altered = structuredClone(eas);
    altered.build.preview[field] = 'production';
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});

test('regression: fail on inherited production settings or embedded credentials', () => {
  for (const change of [
    (c) => { c.build.simulator.extends = 'production'; },
    (c) => { c.build.preview.env = { SUPABASE_SERVICE_ROLE_KEY: 'fixture-only' }; },
    (c) => { c.build.preview.autoSubmit = true; },
  ]) {
    const altered = structuredClone(eas);
    change(altered);
    assert.throws(() => assertSafePreviewProfiles(altered));
  }
});
