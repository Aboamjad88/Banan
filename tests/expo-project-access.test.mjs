import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { verifyProjectAccess, checkProjectAccess } = require('../mobile/scripts/verify-expo-project-access.cjs');

const config = {
  EXPO_TOKEN: 'test-token',
  APPROVED_BANANA_TEST_PROJECT_REF: 'stagingref',
  STAGING_SUPABASE_URL: 'https://stagingref.supabase.co',
  STAGING_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_testkey',
};
function project() {
  return { app: { byId: {
    internalDistributionBuildPrivacy: 'PRIVATE',
    environmentVariables: [{ name: 'EXPO_PUBLIC_SUPABASE_URL', type: 'STRING', visibility: 'PUBLIC', value: config.STAGING_SUPABASE_URL }],
    ownerAccount: { name: 'aboamjad', environmentVariables: [
      { name: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', type: 'STRING', visibility: 'PUBLIC', value: config.STAGING_SUPABASE_PUBLISHABLE_KEY },
    ] },
  } } };
}
test('approved project and preview configuration pass for any authenticated actor', () => {
  assert.doesNotThrow(() => verifyProjectAccess(project(), config));
});
test('rejects wrong owner, absent project, nonprivate distribution and invalid configuration', () => {
  for (const mutate of [
    p => { p.app.byId.ownerAccount.name = 'other'; },
    p => { p.app.byId = null; },
    p => { p.app.byId.internalDistributionBuildPrivacy = 'PUBLIC'; },
    p => { p.app.byId.environmentVariables[0].value = 'https://production.supabase.co'; },
    p => { p.app.byId.ownerAccount.environmentVariables[0].value = 'sb_publishable_other'; },
    p => { p.app.byId.environmentVariables[0].visibility = 'SECRET'; },
    p => { p.app.byId.environmentVariables.push(p.app.byId.environmentVariables[0]); },
    p => { p.app.byId.environmentVariables.push({ name: 'OTHER' }); },
    p => { delete p.app.byId.ownerAccount.environmentVariables; },
  ]) {
    const p = project(); mutate(p);
    assert.throws(() => verifyProjectAccess(p, config));
  }
  assert.throws(() => verifyProjectAccess(project(), { ...config, APPROVED_BANANA_TEST_PROJECT_REF: 'other' }));
});
test('missing token fails before any network access', async () => {
  await assert.rejects(checkProjectAccess({}), /Missing Expo token/);
});
