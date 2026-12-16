import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('manual Android staging workflow cannot run on pushes, PRs, or scheduled triggers', () => {
  const header = workflow.split('\njobs:')[0];
  assert.match(header, /\non:\s*\n\s+workflow_dispatch:/);
  assert.doesNotMatch(header, /^\s+(push|pull_request|pull_request_target|schedule|workflow_run|repository_dispatch):/m);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  assert.match(workflow, /inputs\.confirm_build == 'BUILD-BANANA-TEST-APK'/);
});

test('staging workflow keeps repository permissions read-only and never uploads build artifacts', () => {
  assert.match(workflow, /\npermissions:\s*\n\s+contents: read\s*\n/);
  assert.doesNotMatch(workflow, /(?:contents|actions|packages|deployments|id-token|pull-requests): write/);
  assert.doesNotMatch(workflow, /actions\/upload-artifact|gh release create|eas submit|--auto-submit/);
});

test('manual build cannot bypass staging profile or start a production build', () => {
  const build = workflow.slice(workflow.indexOf('      - name: Start internal Android preview build (manual trigger only)'));
  assert.ok(build.length > 100, 'manual build step must exist');
  assert.match(build, /build --platform android --profile preview/);
  assert.doesNotMatch(build, /--profile production|--platform all|--platform ios/);
});
