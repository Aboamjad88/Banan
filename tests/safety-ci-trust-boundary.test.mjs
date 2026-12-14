import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/banana-safety-tests.yml', import.meta.url), 'utf8');

test('safety checks execute for development pushes and pull requests without privileged PR events', () => {
  const triggers = workflow.split('\nconcurrency:')[0];
  assert.match(triggers, /push:\s*\n\s+branches:\s*\n\s+- 'development\/\*\*'/);
  assert.match(triggers, /pull_request:\s*\n\s+branches:/);
  assert.doesNotMatch(triggers, /pull_request_target:|workflow_run:|repository_dispatch:/);
});

test('safety CI is read-only and checkout never persists credentials', () => {
  assert.match(workflow, /\npermissions:\s*\n\s+contents: read\s*\n/);
  assert.doesNotMatch(workflow, /(?:contents|actions|packages|deployments|id-token|pull-requests): write/);
  assert.match(workflow, /persist-credentials: false/);
});

test('safety CI runs all regression tests and checks mobile types, lint, and Android export', () => {
  assert.match(workflow, /node --test tests\/\*\.test\.mjs/);
  assert.match(workflow, /npm ci/);
  assert.match(workflow, /npm run typecheck/);
  assert.match(workflow, /npm run lint/);
  assert.match(workflow, /expo export --platform android/);
  assert.doesNotMatch(workflow, /eas build|eas submit|npm publish|expo publish/);
});
