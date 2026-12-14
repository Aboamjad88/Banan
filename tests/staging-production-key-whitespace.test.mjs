import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const workflowUrl = new URL('../.github/workflows/android-staging-eas.yml', import.meta.url);

test('production publishable key comparison rejects whitespace and invalid keys before a cloud build', async () => {
  const workflow = await readFile(workflowUrl, 'utf8');
  const step = workflow.split('- name: Reject production publishable key in staging configuration')[1]?.split('- name: Require commit-specific approval')[0];
  assert.ok(step, 'Production key isolation preflight must exist');
  const guard = step.split('case "$PRODUCTION_SUPABASE_PUBLISHABLE_KEY" in')[1]?.split('          if [ "$STAGING_SUPABASE_PUBLISHABLE_KEY"')[0];
  assert.ok(guard, 'Production key validation guard must exist');
  assert.ok(guard.indexOf('*[[:space:]]*)') < guard.indexOf('sb_publishable_?*)'), 'Reject whitespace before accepting publishable key prefix');
  const script = 'case "$PRODUCTION_SUPABASE_PUBLISHABLE_KEY" in' + guard;
  for (const [key, allowed] of [
    ['sb_publishable_production123', true],
    ['sb_publishable_', false],
    ['sb_publishable_a b', false],
    ['sb_publishable_a' + String.fromCharCode(9) + 'b', false],
    ['sb_publishable_a' + String.fromCharCode(10) + 'b', false],
    ['sb_secret_invalid', false],
    ['sb_publishable_ok!', false],
    ['sb_publishable_ok/other', false],
    ['sb_publishable_ok$bad', false],
    ['sb_publishable_valid_ABC-123', true],
  ]) {
    const result = spawnSync('sh', ['-c', script], {
      env: { ...process.env, PRODUCTION_SUPABASE_PUBLISHABLE_KEY: key },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed, 'Unexpected production key validation result for ' + JSON.stringify(key));
  }
});
