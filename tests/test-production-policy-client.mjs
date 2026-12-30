import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRODUCTION_POLICY, productionPolicyForUrl, policyVersionForUrl } from '../mobile/src/productionPolicy.js';
const PRODUCTION_POLICY_URL = 'https://htmxeutnqgrzzrwchbpp.supabase.co';
const staging='https://cfusfmmlvifkfjymhexo.supabase.co';
test('production policy matches the published version and canonical links', () => {
  assert.equal(PRODUCTION_POLICY.effective_date,'2026-12-26');
  assert.equal(PRODUCTION_POLICY.source_sha256,'5edf82e1fff70e77cf7a47d54b8d51437e5542c4d88d9e628a6b5eee1fbe6ae9');
  for(const route of ['privacy','terms','support','account-deletion']) {
    assert.equal(PRODUCTION_POLICY.public_urls[route],`https://banana-marketplace-privacy-support.w7gvyj6twt.chatgpt.site/${route}`);
    assert.match(PRODUCTION_POLICY.public_body_sha256[route],/^[a-f0-9]{64}$/);
  }
  assert.equal(productionPolicyForUrl(PRODUCTION_POLICY_URL),PRODUCTION_POLICY);
});
test('only the exact production backend selects new policy', () => {
  for(const url of [staging,undefined,'','https://banana-offline-production.invalid',`${PRODUCTION_POLICY_URL}.evil.invalid`,`${PRODUCTION_POLICY_URL}/`,PRODUCTION_POLICY_URL.replace('https:','http:'), PRODUCTION_POLICY_URL+'\n', PRODUCTION_POLICY_URL+' ', PRODUCTION_POLICY_URL+'?q=1', PRODUCTION_POLICY_URL+'#x', PRODUCTION_POLICY_URL.replace('https://','https://user@'), PRODUCTION_POLICY_URL.toUpperCase(), PRODUCTION_POLICY_URL.replace('htmxeutnqgrzzrwchbpp','aaaaaaaaaaaaaaaaaaaa'), {}]) {
    assert.equal(productionPolicyForUrl(url),null);
    assert.equal(policyVersionForUrl(url),'2026-12-15');
  }
  assert.equal(policyVersionForUrl(PRODUCTION_POLICY_URL),'2026-12-26');
});
test('registration metadata and version constants match new backend without changing staging', async () => {
  const prior=process.env.EXPO_PUBLIC_SUPABASE_URL;
  try {
    for(const [env,version] of [[staging,'2026-12-15'],[PRODUCTION_POLICY_URL,'2026-12-26']]) {
      process.env.EXPO_PUBLIC_SUPABASE_URL=env;
      const {TERMS_VERSION,PRIVACY_NOTICE_VERSION,registrationAcceptance}=await import(`../mobile/src/registrationEligibility.js?${version}`);
      assert.equal(TERMS_VERSION,version);assert.equal(PRIVACY_NOTICE_VERSION,version);
      assert.equal(registrationAcceptance(false),null);assert.equal(registrationAcceptance(undefined),null);
      const accepted=registrationAcceptance(true,new Date('2026-12-26T00:00:00Z'));
      assert.equal(accepted.terms_version_accepted,version);assert.equal(accepted.privacy_notice_version_acknowledged,version);
      assert.equal(accepted.minimum_age_confirmed,true);assert.equal(accepted.legal_capacity_confirmed,true);
    }
  } finally {if(prior===undefined)delete process.env.EXPO_PUBLIC_SUPABASE_URL;else process.env.EXPO_PUBLIC_SUPABASE_URL=prior;}
});


test('runtime policy source contains no routable Supabase project host', () => {
  const source = readFileSync(new URL('../mobile/src/productionPolicy.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /[a-z0-9]{20}\.supabase\.co/);
  assert.doesNotMatch(source, /\b(?:fetch|createClient)\s*\(/);
});
