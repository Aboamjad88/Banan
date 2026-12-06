import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
const step = (name) => {
  const start = workflow.indexOf('      - name: ' + name);
  assert.ok(start >= 0, 'Missing workflow step: ' + name);
  const end = workflow.indexOf('      - name:', start + 10);
  return { start, body: workflow.slice(start, end < 0 ? undefined : end) };
};

test('production URL isolation is fail-closed before requesting any EAS build', () => {
  const verify = step('Verify the staging project URL is not the production project');
  const exportGuard = step('Reject production Supabase URL in exported Android bundle');
  const build = step('Start internal Android preview build (manual trigger only)');
  assert.ok(verify.start < exportGuard.start && exportGuard.start < build.start);
  assert.match(verify.body, /test -n "\$PRODUCTION_SUPABASE_URL"/);
  assert.match(verify.body, /STAGING_SUPABASE_URL.*PRODUCTION_SUPABASE_URL/);
  assert.match(verify.body, /exit 1/);
  assert.match(exportGuard.body, /test -n "\$PRODUCTION_SUPABASE_URL"/);
  assert.match(exportGuard.body, /grep -R -F -q -- "\$PRODUCTION_SUPABASE_URL"/);
  assert.match(exportGuard.body, /exit 1/);
  assert.doesNotMatch(exportGuard.body, /continue-on-error:\s*true/);
});

test('approved Banana-Test URL must be present in Android export before build', () => {
  const guard = step('Require approved Banana-Test URL in exported Android bundle');
  const build = step('Start internal Android preview build (manual trigger only)');
  assert.ok(guard.start < build.start);
  assert.match(guard.body, /APPROVED_BANANA_TEST_PROJECT_REF/);
  assert.match(guard.body, /grep -R -F -q -- "\$expected_url"/);
  assert.match(guard.body, /if ! grep/);
  assert.match(guard.body, /exit 1/);
});
