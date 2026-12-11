import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('Android export requires the approved Banana-Test URL before EAS cloud build', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const name = 'Require approved Banana-Test URL in exported Android bundle';
  const step = workflow.split('      - name: ' + name + '\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Approved staging bundle presence gate must exist');
  const raw = step.split('        run: |\n')[1];
  assert.ok(raw, 'Bundle gate must have a shell script');
  const script = raw.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  const exportIndex = workflow.indexOf('expo export --platform android');
  const gateIndex = workflow.indexOf(name);
  const buildIndex = workflow.indexOf('eas-cli@16.28.0 build --platform android');
  assert.ok(exportIndex >= 0 && gateIndex > exportIndex && buildIndex > gateIndex,
    'Export and bundle presence validation must precede cloud build');

  // Use a temporary fixture rather than a real build; replace only the fixed export path.
  const dir = mkdtempSync(join(tmpdir(), 'banana-export-gate-'));
  try {
    const fixtureScript = script.replaceAll('/tmp/banana-staging-android-export', dir);
    const cases = [
      ['https://staging123.supabase.co', 'staging123', true],
      ['https://production123.supabase.co', 'staging123', false],
      ['unrelated bundle content', 'staging123', false],
      ['https://staging123.supabase.co', '', false],
    ];
    for (const [bundle, approved, allowed] of cases) {
      writeFileSync(join(dir, 'index.js'), bundle);
      const result = spawnSync('sh', ['-e', '-c', fixtureScript], {
        env: { ...process.env, APPROVED_BANANA_TEST_PROJECT_REF: approved },
        encoding: 'utf8',
      });
      assert.equal(result.status === 0, allowed,
        'Unexpected bundle gate result for ' + JSON.stringify([bundle, approved]) +
        ': ' + (result.stderr || result.stdout));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
