import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('remote EAS environment approval is commit-specific and precedes cloud build', () => {
  const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
  const name = 'Require commit-specific approval of remote EAS preview environment';
  const step = workflow.split('      - name: ' + name + '\n')[1]?.split(/\n      - name: /)[0];
  assert.ok(step, 'Missing commit-specific EAS environment approval gate');
  assert.ok(workflow.indexOf(name) < workflow.indexOf('eas-cli@latest build --platform android'),
    'Approval must happen before cloud build');
  assert.match(step, /vars\.APPROVED_EAS_PREVIEW_BUILD_SHA/);
  assert.match(step, /github\.sha/);
  const script = step.split('        run: |\n')[1]?.split('\n').filter(Boolean)
    .map(line => line.replace(/^          /, '')).join('\n');
  assert.ok(script, 'Missing approval script');
  const sha = 'a'.repeat(40);
  for (const [approved, current, expected] of [
    [sha, sha, true],
    ['', sha, false],
    ['b'.repeat(40), sha, false],
    [sha, 'b'.repeat(40), false],
  ]) {
    const result = spawnSync('sh', ['-e', '-c', script], {
      env: { ...process.env, APPROVED_EAS_PREVIEW_BUILD_SHA: approved, CURRENT_BUILD_SHA: current },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, expected, result.stderr || result.stdout);
  }
});
