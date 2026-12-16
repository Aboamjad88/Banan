import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');
const step = workflow.split('      - name: Require commit-specific approval of remote EAS preview environment\n')[1]
  ?.split(/\n      - name: /)[0];
assert.ok(step, 'Commit-specific approval step is required');
const script = step.split('        run: |\n')[1];
assert.ok(script, 'Approval must be enforced by an executable shell guard');
const shell = script.split('\n').filter(Boolean).map(line => line.replace(/^          /, '')).join('\n');

test('cloud build approval is bound to the exact lowercase 40-character commit SHA', () => {
  const sha = 'a'.repeat(40);
  for (const [approved, current, allowed] of [
    [sha, sha, true],
    ['', sha, false],
    ['a'.repeat(39), sha, false],
    ['a'.repeat(41), sha, false],
    ['A'.repeat(40), sha, false],
    ['g'.repeat(40), sha, false],
    ['b'.repeat(40), sha, false],
    [sha, 'b'.repeat(40), false],
    [sha + '\n', sha, false],
  ]) {
    const result = spawnSync('sh', ['-e', '-c', shell], {
      env: { ...process.env, APPROVED_EAS_PREVIEW_BUILD_SHA: approved, CURRENT_BUILD_SHA: current },
      encoding: 'utf8',
    });
    assert.equal(result.status === 0, allowed, 'Unexpected approval outcome for ' + JSON.stringify([approved, current]));
  }
});

test('manual cloud build requires explicit dispatch and fixed development branch', () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  assert.match(workflow, /inputs\.confirm_build == 'BUILD-BANANA-TEST-APK'/);
  assert.doesNotMatch(workflow.split('permissions:')[0], /\npush:|\npull_request:|\nschedule:/);
});
