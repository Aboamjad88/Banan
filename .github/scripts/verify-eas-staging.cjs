// Read-only EAS preflight. Never print tokens, keys or environment values.
const assert = require('node:assert/strict');
const appId = '0b642f87-9adb-4b60-a27d-0a4ac543adbb';
const testUrl = 'https://cfusfmmlvifkfjymhexo.supabase.co';

function verifyPreview(app, url, key) {
  assert.equal(app.ownerAccount.name, 'aboamjad', 'Unexpected EAS owner');
  assert.equal(app.internalDistributionBuildPrivacy, 'PRIVATE', 'Private distribution required');
  assert.equal(url, testUrl, 'Unexpected staging URL');
  assert.match(key || '', /^sb_publishable_[A-Za-z0-9_-]+$/, 'Invalid staging publishable key');
  const rows = [...app.environmentVariables, ...app.ownerAccount.environmentVariables];
  assert.equal(rows.length, 2, 'Unexpected or duplicate preview variables');
  for (const [name, value] of [
    ['EXPO_PUBLIC_SUPABASE_URL', url],
    ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', key]
  ]) {
    const matching = rows.filter(row => row.name === name);
    assert.equal(matching.length, 1, 'Missing or duplicate preview variable');
    assert.ok(matching[0].type === 'STRING' && matching[0].visibility === 'PUBLIC'
      && matching[0].value === value, 'Preview variable does not match approved staging configuration');
  }
}

function verifyAllowance(account) {
  assert.match(account.subscription.name, /^free$/i, 'EAS account must be on Free');
  const usage = account.usageMetrics.byBillingPeriod;
  assert.equal(usage.totalCost, 0, 'EAS spend must be zero');
  const metrics = usage.planMetrics.filter(m => m.serviceMetric === 'BUILDS' && m.metricType === 'BUILD');
  assert.equal(metrics.length, 1, 'Build allowance unavailable');
  const available = m => Number.isFinite(m?.value) && m.value >= 0
    && Number.isFinite(m?.limit) && m.value < m.limit;
  assert.ok(available(metrics[0]) && available(metrics[0].platformBreakdown?.android),
    'Free Android build allowance unavailable');
}

async function main() {
  const token = process.env.EXPO_TOKEN;
  assert.ok(token, 'Missing Expo token');
  async function query(query) {
    const response = await fetch('https://api.expo.dev/graphql', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    const result = await response.json();
    if (!response.ok || result.errors?.length || !result.data) throw Error('EAS read-only query unavailable');
    return result.data;
  }
  const fields = 'internalDistributionBuildPrivacy environmentVariables(environment: "preview") { name type visibility value } ' +
    'ownerAccount { name environmentVariables(environment: "preview") { name type visibility value } }';
  const app = (await query('query Preview { app { byId(appId: "' + appId + '") { ' + fields + ' } } }')).app.byId;
  verifyPreview(app, process.env.STAGING_SUPABASE_URL, process.env.STAGING_SUPABASE_PUBLISHABLE_KEY);
  console.log('EAS owner, private distribution and Banana-Test preview verified');
  // Discover signing metadata fields without retrieving certificates or credentials.
  try {
    const schema = await query('query SigningSchema { __type(name: "App") { fields { name } } }');
    const names = (schema.__type?.fields || []).map(field => field.name)
      .filter(name => /ios|apple|credential|signing/i.test(name));
    console.log('EAS iOS signing metadata discovery:', names.length ? names.join(', ') : 'unavailable');
  } catch {
    console.log('EAS iOS signing metadata discovery unavailable');
  }
  const date = JSON.stringify(new Date().toISOString());
  const allowanceQuery = `query Allowance {
    app { byId(appId: "${appId}") {
      ownerAccount {
        subscription { name }
        usageMetrics { byBillingPeriod(date: ${date}, service: BUILDS) {
          totalCost
          planMetrics { serviceMetric metricType value limit platformBreakdown { android { value limit } } }
        } }
      }
    } }
  }`;
  const account = (await query(allowanceQuery)).app.byId.ownerAccount;
  verifyAllowance(account);
  console.log('EAS Free plan, zero spend and Android allowance verified');
}

if (require.main === module) main().catch(() => {
  // Assertion messages can contain key values. Keep failure output generic.
  console.error('EAS preview, privacy or free-allowance verification failed. No build permitted.');
  process.exitCode = 1;
});
module.exports = { verifyPreview, verifyAllowance };
