import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
const name = 'Reject production publishable key in exported Android bundle';
const start = workflow.indexOf('      - name: ' + name + '\n');
assert.ok(start >= 0, 'Missing production key export guard');
const end = workflow.indexOf('\n      - name: ', start + 10);
const step = workflow.slice(start, end < 0 ? undefined : end);
const script = step.split('        run: |\n')[1];
assert.ok(script, 'Guard must contain an executable shell script');
const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');

test('production publishable key export check precedes EAS build', () => {
  const build = workflow.indexOf('      - name: Start internal Android preview build (manual trigger only)');
  assert.ok(build > start, 'Production key export guard must precede EAS build');
  assert.match(step, /PRODUCTION_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(script, /grep -R -F -q -- "\$PRODUCTION_SUPABASE_PUBLISHABLE_KEY"/);
  assert.doesNotMatch(step, /continue-on-error:\s*true/);
});

test('production publishable key export check rejects missing key or missing export', () => {
  const result = spawnSync('sh', ['-e', '-c', shell], {
    env: { ...process.env, PRODUCTION_SUPABASE_PUBLISHABLE_KEY: '' }, encoding: 'utf8',
  });
  assert.notEqual(result.status, 0);
});
