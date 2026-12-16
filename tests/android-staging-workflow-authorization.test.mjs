import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('Android cloud builds require explicit manual confirmation on the dedicated development branch', () => {
  const header = workflow.split('\npermissions:')[0];
  assert.match(header, /workflow_dispatch:/);
  assert.match(header, /confirm_build:/);
  assert.doesNotMatch(header, /(?:^|\n)\s*(?:push|pull_request|pull_request_target|schedule|workflow_run|repository_dispatch):/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  assert.match(workflow, /inputs\.confirm_build == 'BUILD-BANANA-TEST-APK'/);
});

test('Android staging workflow remains read-only and does not persist checkout credentials', () => {
  assert.match(workflow, /\npermissions:\s*\n\s+contents: read\s*\n/);
  assert.doesNotMatch(workflow, /(?:contents|actions|packages|deployments|id-token|pull-requests): write/);
  assert.match(workflow, /persist-credentials: false/);
});

test('Android staging build fails closed without approved Banana-Test environment and code verification', () => {
  for (const marker of [
    'APPROVED_BANANA_TEST_PROJECT_REF',
    'APPROVED_EAS_PREVIEW_BUILD_SHA',
    'PRODUCTION_SUPABASE_URL',
    'STAGING_SUPABASE_PUBLISHABLE_KEY',
    'Reject Supabase secret keys in exported Android bundle',
    'Reject legacy Supabase service-role JWTs in exported Android bundle',
    'Reject unapproved Supabase project URLs in exported Android bundle',
    'Require approved Banana-Test URL in exported Android bundle',
    'npm ci',
    'npm run typecheck',
    'npm run lint',
  ]) assert.ok(workflow.includes(marker), `Missing staging build safeguard: ${marker}`);
  assert.doesNotMatch(workflow, /eas submit|expo publish|npm publish/);
});


test('Android cloud build uses a reviewed fixed EAS CLI version rather than floating latest', () => {
  assert.doesNotMatch(workflow, /eas-cli@latest/);
  const commands = [...workflow.matchAll(/npx --yes eas-cli@([^\s]+) (?:whoami|build)/g)];
  assert.equal(commands.length, 2, 'Expected account check and cloud build command');
  for (const command of commands) assert.equal(command[1], '16.28.0');
});
