import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const eligibility = await readFile(new URL('../mobile/src/registrationEligibility.js', import.meta.url), 'utf8');
const source = await readFile(new URL('../mobile/src/rulesAcceptance.js', import.meta.url), 'utf8');
const policy = await readFile(new URL('../mobile/src/productionPolicy.js', import.meta.url), 'utf8');
async function loadForBackend(url) {
  const eligibilityModule = dataUrl(eligibility
    .replace("'./productionPolicy.js'", JSON.stringify(dataUrl(policy)))
    .replace('process.env.EXPO_PUBLIC_SUPABASE_URL', JSON.stringify(url)));
  return import(dataUrl(source.replace("'./registrationEligibility'", JSON.stringify(eligibilityModule))));
}
const { readRulesAcceptance, saveRulesAcceptance } = await loadForBackend('https://cfusfmmlvifkfjymhexo.supabase.co');
function stub(responses) {
  const calls = [];
  return { calls, client: { rpc: async (...args) => { calls.push(args); return responses.shift(); } } };
}
const ok = data => ({ data, error: null });
test('saved eligibility and rules restore both true', async () => {
  const {client, calls} = stub([ok(true), ok(true)]);
  assert.deepEqual(await readRulesAcceptance(client), {legal:true,rules:true});
  assert.deepEqual(calls.map(c=>c[0]), ['banana_account_eligibility_accepted','banana_marketplace_rules_accepted']);
});
test('new account and partially accepted account remain distinct', async () => {
  assert.deepEqual(await readRulesAcceptance(stub([ok(false), ok(false)]).client),{legal:false,rules:false});
  assert.deepEqual(await readRulesAcceptance(stub([ok(true), ok(false)]).client),{legal:true,rules:false});
});
test('read errors and inconsistent or malformed data fail closed', async () => {
  for (const responses of [[{error:new Error('offline')},ok(false)],[ok(false),ok(true)],[ok(null),ok(false)],[ok(true),{error:true}]])
    await assert.rejects(readRulesAcceptance(stub(responses).client));
});
test('no writes without express confirmation', async () => {
  const {client,calls}=stub([]);
  await assert.rejects(saveRulesAcceptance(client,false,false));
  assert.equal(calls.length,0);
});
test('new acceptance writes exact eligibility before rules', async () => {
  const {client,calls}=stub([ok(true),ok(true)]);
  await saveRulesAcceptance(client,false,true);
  assert.deepEqual(calls,[['banana_accept_account_eligibility',{p_terms_version:'2026-12-15',p_privacy_version:'2026-12-15',p_age_confirmed:true,p_capacity_confirmed:true}],['banana_accept_marketplace_rules',{p_version:'2026-12'}]]);
});
test('saved eligibility is not rewritten when only marketplace rules remain', async () => {
  const {client,calls}=stub([ok(true)]);
  await saveRulesAcceptance(client,true,true);
  assert.deepEqual(calls,[['banana_accept_marketplace_rules',{p_version:'2026-12'}]]);
});
test('failed eligibility stops before rules and failed rules is not success', async () => {
  const {client,calls}=stub([ok(false)]);
  await assert.rejects(saveRulesAcceptance(client,false,true));
  assert.equal(calls.length,1);
  await assert.rejects(saveRulesAcceptance(stub([ok(false)]).client,true,true));
});

test('a failed rules save can recover without rewriting stored eligibility', async () => {
  const first = stub([ok(true), {data: null, error: new Error('offline')}]);
  await assert.rejects(saveRulesAcceptance(first.client, false, true));
  const second = stub([ok(true), ok(false), ok(true)]);
  const saved = await readRulesAcceptance(second.client);
  await saveRulesAcceptance(second.client, saved.legal, true);
  assert.deepEqual(second.calls.map(c => c[0]), [
    'banana_account_eligibility_accepted',
    'banana_marketplace_rules_accepted',
    'banana_accept_marketplace_rules',
  ]);
});
test('different account clients never share the stored acceptance result', async () => {
  const accepted = stub([ok(true), ok(true)]);
  const fresh = stub([ok(false), ok(false)]);
  const results = await Promise.all([readRulesAcceptance(accepted.client), readRulesAcceptance(fresh.client)]);
  assert.deepEqual(results, [{legal:true,rules:true}, {legal:false,rules:false}]);
  assert.equal(accepted.calls.length, 2);
  assert.equal(fresh.calls.length, 2);
});


test('production policy uses the reviewed December 26 version without changing Banana-Test', async () => {
  const { saveRulesAcceptance: saveProductionAcceptance } = await loadForBackend('https://htmxeutnqgrzzrwchbpp.supabase.co');
  const { client, calls } = stub([ok(true), ok(true)]);
  await saveProductionAcceptance(client, false, true);
  assert.deepEqual(calls, [['banana_accept_account_eligibility', {p_terms_version:'2026-12-26',p_privacy_version:'2026-12-26',p_age_confirmed:true,p_capacity_confirmed:true}], ['banana_accept_marketplace_rules', {p_version:'2026-12'}]]);
});
