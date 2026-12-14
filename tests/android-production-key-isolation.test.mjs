import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

// Exercise the actual shell preflight, not a reimplementation of its logic.
test('Android staging build rejects matching or malformed production publishable keys', async () => {
  const workflow = await readFile(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const step = workflow.split('      - name: Reject production publishable key in staging configuration\n')[1]
    ?.split('\n      - name: ')[0];
  assert.ok(step, 'Production publishable-key isolation step must exist');
  const script = step.split('        run: |\n')[1];
  assert.ok(script, 'Production publishable-key guard must be executable');
  const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  const cases = [
    ['sb_publishable_staging123', 'sb_publishable_production123', true],
    ['sb_publishable_staging123', 'sb_publishable_staging123', false],
    ['sb_publishable_staging123', '', false],
    ['sb_publishable_staging123', 'sb_publishable_', false],
    ['sb_publishable_staging123', 'sb_publishable_production 123', false],
    ['sb_publishable_staging123', 'sb_secret_production123', false],
    ['sb_publishable_staging123', 'service_role_secret', false],
  ];
  for (const [staging, production, allowed] of cases) {
    const result = spawnSync('sh', ['-e', '-c', shell], {
      env: {
        ...process.env,
        STAGING_SUPABASE_PUBLISHABLE_KEY: staging,
        PRODUCTION_SUPABASE_PUBLISHABLE_KEY: production,
      },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed,
      'Unexpected production-key isolation result for ' + JSON.stringify(production) +
      ': ' + (result.stderr || result.stdout));
  }
});
