import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('Android staging export rejects any additional Supabase publishable key', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const name = 'Reject unapproved Supabase publishable keys in exported Android bundle';
  const step = workflow.split('      - name: ' + name + '\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Publishable key isolation gate must exist');
  const script = step.split('        run: |\n')[1]?.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');
  assert.ok(script?.startsWith("node - <<'NODE'"));
  assert.ok(workflow.indexOf(name) > workflow.indexOf('expo export --platform android'));
  assert.ok(workflow.indexOf(name) < workflow.indexOf('eas-cli@16.28.0 build --platform android'));
  const dir = mkdtempSync(join(tmpdir(), 'banana-key-isolation-'));
  try {
    const fixture = script.replaceAll('/tmp/banana-staging-android-export', dir);
    const approved = 'sb_publishable_approved123';
    for (const [contents, expected, file = 'index.js'] of [
      [approved, true],
      [approved + 'adjacentHermesString', true, 'bundle.hbc'],
      [approved + 'sb_publishable_other456', false, 'bundle.hbc'],
      [approved + ' ' + 'sb_publishable_other456', false],
      ['sb_publishable_other456', false],
      ['no publishable key', true],
    ]) {
      writeFileSync(join(dir, file), contents);
      const result = spawnSync('sh', ['-e', '-c', fixture], {
        env: { ...process.env, STAGING_SUPABASE_PUBLISHABLE_KEY: approved },
        encoding: 'utf8',
      });
      rmSync(join(dir, file));
      assert.equal(result.status === 0, expected, result.stderr || result.stdout);
    }
    writeFileSync(join(dir, 'index.js'), approved);
    const invalid = spawnSync('sh', ['-e', '-c', fixture], {
      env: { ...process.env, STAGING_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_unsafe' },
      encoding: 'utf8',
    });
    assert.notEqual(invalid.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
