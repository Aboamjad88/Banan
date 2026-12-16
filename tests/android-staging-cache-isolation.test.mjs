import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('manual Banana-Test APK build discards potentially stale EAS caches', () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  const build = workflow.slice(workflow.indexOf('      - name: Start internal Android preview build (manual trigger only)'));
  assert.match(build, /eas-cli@16.28.0 build --platform android --profile preview --non-interactive --clear-cache/);
  assert.doesNotMatch(build, /--auto-submit|--profile production/);
});
