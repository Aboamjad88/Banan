import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const config = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

test('Android tester build remains a private installable APK', () => {
  assert.equal(config.build.preview.distribution, 'internal');
  assert.equal(config.build.preview.environment, 'preview');
  assert.equal(config.build.preview.android.buildType, 'apk');
});

test('production Android release remains a store bundle, not a tester APK', () => {
  assert.equal(config.build.production.environment, 'production');
  assert.equal(config.build.production.android.buildType, 'app-bundle');
});

test('simulator profile cannot silently replace the private Android tester build', () => {
  assert.equal(config.build.simulator.extends, 'preview');
  assert.equal(config.build.simulator.ios.simulator, true);
});

test('staging workflow blocks local Expo environment overrides before EAS build', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const guard = workflow.indexOf('Verify resolved Expo public config points to Banana-Test');
  const build = workflow.indexOf('Start internal Android preview build (manual trigger only)');
  assert.ok(guard > 0 && build > guard, 'Local env-file guard must precede the cloud build');
  for (const filename of ['.env', '.env.local', '.env.production', '.env.production.local', '.env.development', '.env.development.local', '.env.test', '.env.test.local', '.env.preview', '.env.preview.local']) {
    assert.ok(workflow.includes(`'${filename}'`), `Missing local environment override guard: ${filename}`);
  }
  assert.match(workflow, /fs\.existsSync\(filename\)/);
  assert.match(workflow, /Unexpected local Expo env file/);
  assert.match(workflow, /APPROVED_BANANA_TEST_PROJECT_REF/);
  assert.match(workflow, /Resolved public staging URL mismatch/);
});
