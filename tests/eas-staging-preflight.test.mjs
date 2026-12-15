import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url);
const { verifyPreview, verifyAllowance } = require('../.github/scripts/verify-eas-staging.cjs');
const url = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const key = 'sb_publishable_test';
function preview() {
  return {
    internalDistributionBuildPrivacy: 'PRIVATE',
    ownerAccount: { name: 'aboamjad', environmentVariables: [] },
    environmentVariables: [
      { name: 'EXPO_PUBLIC_SUPABASE_URL', type: 'STRING', visibility: 'PUBLIC', value: url },
      { name: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', type: 'STRING', visibility: 'PUBLIC', value: key }
    ]
  };
}
function account() {
  return { subscription: { name: 'free' }, usageMetrics: { byBillingPeriod: {
    totalCost: 0, planMetrics: [{ serviceMetric: 'BUILDS', metricType: 'BUILD', value: 1, limit: 5,
      platformBreakdown: { android: { value: 1, limit: 5 } } }]
  } } };
}
test('preview requires private distribution and exact staging settings', () => {
  verifyPreview(preview(), url, key);
  const app = preview();
  app.ownerAccount.environmentVariables.push(app.environmentVariables[0]);
  assert.throws(() => verifyPreview(app, url, key));
  const publicApp = preview();
  publicApp.internalDistributionBuildPrivacy = 'PUBLIC';
  assert.throws(() => verifyPreview(publicApp, url, key));
  assert.throws(() => verifyPreview(preview(), 'https://example.com', key));
});
test('free allowance must be available for Android and have zero spend', () => {
  verifyAllowance(account());
  const spent = account();
  spent.usageMetrics.byBillingPeriod.totalCost = 1;
  assert.throws(() => verifyAllowance(spent));
  const exhausted = account();
  exhausted.usageMetrics.byBillingPeriod.planMetrics[0].platformBreakdown.android.value = 5;
  assert.throws(() => verifyAllowance(exhausted));
});
test('development build retains SHA approval and all checks before EAS', () => {
  const workflow = readFileSync(new URL('../.github/workflows/banana-android-staging.yml', import.meta.url), 'utf8');
  const beforeBuild = workflow.slice(0, workflow.indexOf('run: npx --yes eas-cli@16.28.0 build'));
  for (const guard of ['Verify remote EAS preview', 'APPROVED_EAS_PREVIEW_BUILD_SHA',
    'APPROVED_EAS_PREVIEW_BUILD_SHA" != "$CURRENT_BUILD_SHA', 'Require an available zero-cost EAS Android build']) {
    assert.ok(beforeBuild.includes(guard), guard);
  }
  assert.match(workflow, /github\.ref == 'refs\/heads\/development\/ios-admin-privacy-20261215'/);
  assert.doesNotMatch(workflow, /actions\/upload-artifact|eas submit|--auto-submit/);
});
