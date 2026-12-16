import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const configure = require('../mobile/app.config.js');
const base = require('../mobile/app.json').expo;
const manifest = require('../mobile/config/ios-privacy-manifest.json');

function withEnvironment(values, action) {
  const old = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    action();
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('staging contains reviewed provisional privacy declarations', () => {
  withEnvironment({
    EAS_BUILD_PROFILE: 'preview',
    EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline_validation',
  }, () => {
    assert.deepEqual(configure({ config: base }).ios.privacyManifests, manifest);
    assert.equal(manifest.NSPrivacyTracking, false);
    assert.equal(new Set(manifest.NSPrivacyCollectedDataTypes.map(e => e.NSPrivacyCollectedDataType)).size, 8);
  });
});

test('staging declarations do not change the production configuration', () => {
  withEnvironment({
    EAS_BUILD_PROFILE: 'production',
    EXPO_PUBLIC_SUPABASE_URL: undefined,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
  }, () => assert.deepEqual(configure({ config: base }), base));
});
