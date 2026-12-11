import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('Android bundle must include approved staging publishable key before EAS build', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const name = 'Require approved publishable key in exported Android bundle';
  const step = workflow.split('      - name: ' + name + '\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Publishable key bundle gate must exist');
  const raw = step.split('        run: |\n')[1];
  assert.ok(raw, 'Bundle gate must have a shell script');
  const script = raw.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  const exportIndex = workflow.indexOf('expo export --platform android');
  const gateIndex = workflow.indexOf(name);
  const buildIndex = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(exportIndex >= 0 && gateIndex > exportIndex && buildIndex > gateIndex,
    'Export and key verification must precede cloud build');

  const dir = mkdtempSync(join(tmpdir(), 'banana-key-gate-'));
  try {
    const fixtureScript = script.replaceAll('/tmp/banana-staging-android-export', dir);
    const cases = [
      ['bundle sb_publishable_approved123 end', 'sb_publishable_approved123', true],
      ['bundle sb_publishable_wrong123 end', 'sb_publishable_approved123', false],
      ['bundle has no publishable key', 'sb_publishable_approved123', false],
      ['bundle sb_publishable_approved123 end', '', false],
    ];
    for (const [bundle, key, allowed] of cases) {
      writeFileSync(join(dir, 'index.js'), bundle);
      const result = spawnSync('sh', ['-e', '-c', fixtureScript], {
        env: { ...process.env, STAGING_SUPABASE_PUBLISHABLE_KEY: key },
        encoding: 'utf8',
      });
      assert.equal(result.status === 0, allowed,
        'Unexpected key gate result for case ' + JSON.stringify([bundle, key]) +
        ': ' + (result.stderr || result.stdout));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
