// Read-only EAS metadata inspection. Never request certificate contents or print credentials.
const assert = require('node:assert/strict');
const appId = '0b642f87-9adb-4b60-a27d-0a4ac543adbb';
const bundle = 'com.bananamarketplace.app.staging';
function typeName(t) {
  while (t && !t.name) t = t.ofType;
  return t?.name;
}
function usable(field) {
  return field && !field.args.some(a => a.type.kind === 'NON_NULL' && a.defaultValue == null);
}
async function main() {
  assert.ok(process.env.EXPO_TOKEN);
  async function query(query) {
    const response = await fetch('https://api.expo.dev/graphql', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + process.env.EXPO_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    const result = await response.json();
    if (!response.ok || result.errors?.length || !result.data) throw Error('Query unavailable');
    return result.data;
  }
  async function fields(name) {
    assert.match(name || '', /^[A-Za-z_][A-Za-z0-9_]*$/);
    const result = await query('query { __type(name: ' + JSON.stringify(name) +
      ') { fields { name args { name defaultValue type { kind } } type { kind name ofType { kind name ofType { kind name ofType { kind name } } } } } } }');
    return result.__type?.fields || [];
  }
  const appFields = await fields('App');
  const credentials = appFields.find(f => f.name === 'iosAppCredentials');
  if (!usable(credentials)) throw Error('Signing metadata unavailable');
  const credentialFields = await fields(typeName(credentials.type));
  const find = name => credentialFields.find(f => f.name === name && usable(f));
  const identifier = find('appleAppIdentifier') || find('appIdentifier');
  if (!identifier) throw Error('Bundle identifier metadata unavailable');
  const identifierFields = await fields(typeName(identifier.type));
  if (!identifierFields.some(f => f.name === 'bundleIdentifier' && usable(f))) throw Error('Bundle metadata unavailable');
  const selection = [identifier.name + ' { bundleIdentifier }'];
  for (const name of ['distributionCertificate', 'provisioningProfile']) {
    const field = find(name);
    if (field && (await fields(typeName(field.type))).some(f => f.name === 'id' && usable(f))) {
      selection.push(name + ' { id }');
    }
  }
  const data = await query('query SigningMetadata { app { byId(appId: "' + appId +
    '") { ownerAccount { name } iosAppCredentials { ' + selection.join(' ') + ' } } } }');
  const app = data.app.byId;
  assert.equal(app.ownerAccount.name, 'aboamjad');
  const matches = app.iosAppCredentials.filter(c => c[identifier.name]?.bundleIdentifier === bundle);
  console.log('Staging iOS signing records:', matches.length);
  console.log('Staging distribution certificate linked:', selection.some(s => s.startsWith('distributionCertificate'))
    ? matches.some(c => Boolean(c.distributionCertificate?.id)) : 'unknown');
  console.log('Staging provisioning profile linked:', selection.some(s => s.startsWith('provisioningProfile'))
    ? matches.some(c => Boolean(c.provisioningProfile?.id)) : 'unknown');
  console.log('Device registration and current Apple membership still require owner verification.');
}
if (require.main === module) main().catch(() => {
  console.error('EAS iOS signing metadata unavailable; no credentials were changed and no build was started.');
  process.exitCode = 1;
});
