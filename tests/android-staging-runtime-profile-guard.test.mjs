import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
const eas = JSON.parse(readFileSync(new URL('../mobile/eas.json', import.meta.url), 'utf8'));

test('manual staging workflow validates the effective EAS preview build profile before cloud build', () => {
  const check = workflow.indexOf('      - name: Validate EAS preview APK profile before cloud build');
  const build = workflow.indexOf('      - name: Start internal Android preview build (manual trigger only)');
  assert.ok(check > 0 && check < build, 'profile check must precede cloud build');
  const guard = workflow.slice(check, build);
  for (const field of ['preview.environment', 'preview.distribution', 'preview.android?.buildType', 'preview.channel']) {
    assert.ok(guard.includes(field), 'missing profile validation: ' + field);
  }
  assert.match(guard, /banana-test-preview/);
  assert.match(guard, /assert\.notEqual\(preview\.channel, production\.channel/);
});

test('staging profile is an internal preview APK, isolated from production channel', () => {
  assert.equal(eas.build.preview.environment, 'preview');
  assert.equal(eas.build.preview.distribution, 'internal');
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.preview.channel, 'banana-test-preview');
  assert.notEqual(eas.build.preview.channel, eas.build.production.channel);
  assert.notEqual(eas.build.preview.environment, eas.build.production.environment);
});
