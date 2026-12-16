import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
const require = createRequire(import.meta.url);
const { verify } = require('../mobile/scripts/verify-ios-staging.cjs');
const app = require('../mobile/app.json').expo;
const eas = require('../mobile/eas.json');

test('offline iPhone preflight checks the staging identities and icon assets', () => {
  const script = fileURLToPath(new URL('../mobile/scripts/verify-ios-staging.cjs', import.meta.url));
  for (const directory of ['../', '../mobile/']) {
    const cwd = fileURLToPath(new URL(directory, import.meta.url));
    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, `Preflight failed from ${cwd}: ${result.error ?? result.stderr}`);
  }
});

test('iPhone preflight rejects production and simulator profile drift', () => {
  const previous = { url: process.env.EXPO_PUBLIC_SUPABASE_URL, key: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, profile: process.env.EAS_BUILD_PROFILE };
  try {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://cfusfmmlvifkfjymhexo.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_offline_validation';
    process.env.EAS_BUILD_PROFILE = 'preview';
    verify(app, eas);
    for (const change of [
      c => { c.build.preview.environment = 'production'; },
      c => { c.build.preview.distribution = 'store'; },
      c => { c.build.preview.autoSubmit = true; },
      c => { c.build.simulator.ios.simulator = false; },
      c => { c.build.simulator.extends = 'production'; },
    ]) {
      const copy = structuredClone(eas);
      change(copy);
      assert.throws(() => verify(app, copy));
    }
  } finally {
    for (const [key, value] of Object.entries({ EXPO_PUBLIC_SUPABASE_URL: previous.url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: previous.key, EAS_BUILD_PROFILE: previous.profile })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
