// Verify the authenticated Expo project and its preview environment without exposing credentials.
const APP_ID = '0b642f87-9adb-4b60-a27d-0a4ac543adbb';
const OWNER = 'aboamjad';

function verifyProjectAccess(result, config) {
  const fail = () => { throw new Error('Approved Expo project or Banana-Test preview access could not be verified'); };
  const app = result?.app?.byId;
  const ref = config.APPROVED_BANANA_TEST_PROJECT_REF;
  const url = config.STAGING_SUPABASE_URL;
  const key = config.STAGING_SUPABASE_PUBLISHABLE_KEY;
  if (!/^[a-z0-9]+$/.test(ref || '') || url !== `https://${ref}.supabase.co` ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key || '') ||
      app?.ownerAccount?.name !== OWNER || app?.internalDistributionBuildPrivacy !== 'PRIVATE' ||
      !Array.isArray(app.environmentVariables) || !Array.isArray(app.ownerAccount.environmentVariables)) fail();
  const rows = [...app.environmentVariables, ...app.ownerAccount.environmentVariables];
  if (rows.length !== 2 || rows.some(v => !v || v.type !== 'STRING' || v.visibility !== 'PUBLIC') ||
      rows.filter(v => v.name === 'EXPO_PUBLIC_SUPABASE_URL' && v.value === url).length !== 1 ||
      rows.filter(v => v.name === 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY' && v.value === key).length !== 1) fail();
}

async function checkProjectAccess(env) {
  if (!env.EXPO_TOKEN) throw new Error('Missing Expo token');
  const fields = 'environmentVariables(environment: "preview") { name type visibility value }';
  const query = 'query VerifyProjectAccess { app { byId(appId: "' + APP_ID + '") { ' +
    'internalDistributionBuildPrivacy ' + fields + ' ownerAccount { name ' + fields + ' } } } }';
  const response = await fetch('https://api.expo.dev/graphql', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Authorization: 'Bearer ' + env.EXPO_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const result = await response.json();
  if (!response.ok || result.errors?.length || !result.data) throw new Error('Expo project query failed');
  verifyProjectAccess(result.data, env);
}

if (require.main === module) {
  checkProjectAccess(process.env).then(() => {
    console.log('Approved Expo project owner, private distribution and Banana-Test preview verified');
  }).catch(() => {
    console.error('Expo project access or staging configuration could not be verified; refusing build');
    process.exitCode = 1;
  });
}
module.exports = { verifyProjectAccess, checkProjectAccess };
