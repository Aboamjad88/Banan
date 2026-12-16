// Guard against moving the paid/manual EAS build ahead of local staging safety checks.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

function stepIndex(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp('^\\s*- name: ' + escaped + '\\s*$', 'm').exec(workflow);
  assert.ok(match, 'Missing mandatory staging preflight step: ' + name);
  return match.index;
}

test('all staging safety checks precede the manual EAS cloud build', () => {
  const build = stepIndex('Start internal Android preview build (manual trigger only)');
  const required = [
    'Validate Expo authentication and staging environment',
    'Verify the staging project URL is not the production project',
    'Reject production publishable key in staging configuration',
    'Require commit-specific approval of remote EAS preview environment',
    'Verify Expo project and Android package identity before cloud build',
    'Validate EAS preview APK profile before cloud build',
    'Run shared native preview validators before cloud build',
    'Verify Expo account access before requesting a build',
    'Reject local Expo environment files before dependency install or export',
    'Install dependencies',
    'Run JavaScript safety tests before cloud build',
    'Check mobile TypeScript before cloud build',
    'Lint mobile app before cloud build',
    'Verify Android JavaScript bundle before cloud build',
    'Reject production Supabase URL in exported Android bundle',
    'Reject Supabase secret keys in exported Android bundle',
    'Reject legacy Supabase service-role JWTs in exported Android bundle',
    'Require approved Banana-Test URL in exported Android bundle',
    'Reject unapproved Supabase project URLs in exported Android bundle',
    'Require approved publishable key in exported Android bundle',
    'Reject unapproved Supabase publishable keys in exported Android bundle',
    'Verify resolved Expo public config points to Banana-Test',
    'Require an available zero-cost EAS Android build',
  ];
  for (const name of required) {
    assert.ok(stepIndex(name) < build, 'Unsafe ordering: ' + name + ' occurs after EAS build');
  }
  const freeBuild = workflow.slice(stepIndex('Require an available zero-cost EAS Android build'), build);
  assert.match(freeBuild, /subscription\.name, \/\^free\$\/i/);
  assert.match(freeBuild, /usage\.totalCost, 0/);
  assert.match(freeBuild, /No free Android build allowance remains; refusing build/);
  assert.match(freeBuild, /platformBreakdown \{ android \{ value limit \} \}/);
  assert.match(freeBuild, /available\(metrics\[0\]\.platformBreakdown\?\.android\)/);
});

test('manual staging build is not triggered by push, PR, or schedule', () => {
  assert.match(workflow, /^on:\s*\n\s+workflow_dispatch:/m);
  assert.doesNotMatch(workflow, /^\s{2}(?:push|pull_request|pull_request_target|schedule|workflow_run):/m);
  assert.match(workflow, /inputs\.confirm_build == 'BUILD-BANANA-TEST-APK'/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/chat-eligibility-backend-gate-20261216'/);
  assert.match(workflow, /cancel-in-progress: false/);
});

test('cloud build waits for completion and cannot automatically submit', () => {
  const command = workflow.match(/^\s*run: (npx[^\n]*eas-cli[^\n]*build[^\n]*)$/m)?.[1];
  assert.ok(command, 'Missing explicit EAS build command');
  assert.match(command, /--platform android\b/);
  assert.match(command, /--profile preview\b/);
  assert.doesNotMatch(command, /--no-wait|--auto-submit|--submit/);
});


test('shared native preview validators run before any cloud build without requiring a new production-ref variable', () => {
  const preflight = stepIndex('Run shared native preview validators before cloud build');
  const build = stepIndex('Start internal Android preview build (manual trigger only)');
  const block = workflow.slice(preflight, stepIndex('Verify Expo account access before requesting a build'));
  assert.ok(preflight < build);
  assert.match(block, /node scripts\/verify-preview-profile\.cjs/);
  assert.match(block, /node scripts\/verify-banana-test-preview\.mjs/);
  assert.match(block, /PRODUCTION_SUPABASE_URL: \$\{\{ vars\.PRODUCTION_SUPABASE_URL \}\}/);
  assert.match(block, /export PRODUCTION_SUPABASE_PROJECT_REF=/);
  assert.doesNotMatch(block, /vars\.PRODUCTION_SUPABASE_PROJECT_REF/);
});
