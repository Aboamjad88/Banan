import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('Android staging preflight rejects malformed publishable keys before build', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const section = workflow.split('      - name: Validate Expo authentication and staging environment\n')[1]?.split('      - name: Verify the staging project URL')[0];
  assert.ok(section, 'Staging preflight must exist');
  const start = section.indexOf('          case "$STAGING_SUPABASE_PUBLISHABLE_KEY" in');
  assert.ok(start >= 0, 'Staging key guard must exist');
  const tail = section.slice(start);
  const end = tail.indexOf('\n          esac');
  assert.ok(end >= 0, 'Staging key guard must terminate');
  const script = tail.slice(0, end + '\n          esac'.length).split('\n').map(line => line.replace(/^          /, '')).join('\n');
  assert.ok(workflow.indexOf('Validate Expo authentication and staging environment') < workflow.indexOf('Start internal Android preview build'));
  for (const [key, allowed] of [
    ['sb_publishable_validABC-123_', true],
    ['sb_publishable_a', true],
    ['sb_publishable_', false],
    ['sb_publishable_a b', false],
    ['sb_publishable_a\tb', false],
    ['sb_publishable_ok!', false],
    ['sb_publishable_ok/other', false],
    ['sb_publishable_ok$bad', false],
    ['sb_secret_unsafe', false],
  ]) {
    const result = spawnSync('sh', ['-c', script], {
      env: { ...process.env, STAGING_SUPABASE_PUBLISHABLE_KEY: key },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed, 'Unexpected staging key result for ' + JSON.stringify(key) + ': ' + result.stderr);
  }
});
