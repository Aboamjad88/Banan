import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const config = require('../mobile/app.json').expo;
const resolve = require('../mobile/app.config.js');
const preview = () => resolve({ config });

test('preview builds require Banana-Test and use separate install and link identities', t => {
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' };
  for (const profile of [undefined, 'preview', 'simulator']) {
    if (profile) process.env.EAS_BUILD_PROFILE = profile;
    const app = preview();
    assert.equal(app.android.package, 'com.bananamarketplace.app.staging');
    assert.equal(app.ios.bundleIdentifier, 'com.bananamarketplace.app.staging');
    assert.notEqual(app.scheme, config.scheme);
    assert.equal(app.android.allowBackup, false);
  }
  process.env.EAS_BUILD_PROFILE = 'production';
  assert.throws(preview, /Production/);
  process.env.EAS_BUILD_PROFILE = 'preview';
  delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert.throws(preview, /Banana-Test/);
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://other.supabase.co';
  assert.throws(preview, /Banana-Test/);
  process.env.EAS_BUILD_PROFILE = 'production';
  assert.throws(preview, /Production EAS builds are locked/);
  delete process.env.EAS_BUILD_PROFILE;
  assert.equal(preview(), config);
});

test('staging identity requires a client-safe key even before EAS sets its profile', t => {
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = { EXPO_PUBLIC_SUPABASE_URL: 'https://cfusfmmlvifkfjymhexo.supabase.co' };
  for (const key of [undefined, 'sb_secret_test', 'sb_publishable_', 'sb_publishable_bad key']) {
    if (key === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
    assert.throws(preview, /Banana-Test/);
  }
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  assert.equal(preview().android.package, 'com.bananamarketplace.app.staging');
});
