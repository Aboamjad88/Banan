import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261216000000_account_age_terms_backend_gate.sql', import.meta.url), 'utf8');
const mobile = readFileSync(new URL('../mobile/src/app/rules.jsx', import.meta.url), 'utf8');
const acceptance = readFileSync(new URL('../mobile/src/rulesAcceptance.js', import.meta.url), 'utf8');
const web = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('database-owned eligibility acceptance is required by the server-side marketplace rules gate', () => {
  assert.match(migration, /create table banana_private\.account_legal_acceptance/);
  assert.match(migration, /references auth\.users\(id\) on delete cascade/);
  assert.match(migration, /terms_version = '2026-12-15'/);
  assert.match(migration, /privacy_version = '2026-12-15'/);
  assert.match(migration, /p_age_confirmed is distinct from true/);
  assert.match(migration, /p_capacity_confirmed is distinct from true/);
  assert.match(migration, /not public\.banana_account_eligibility_accepted\(\)/);
  assert.match(migration, /select public\.banana_account_eligibility_accepted\(\)[\s\S]*exists \([\s\S]*marketplace_rules_acceptance/);
  assert.match(migration, /revoke all on table banana_private\.account_legal_acceptance from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.banana_accept_account_eligibility\(text,text,boolean,boolean\) to authenticated/);
});

test('mobile and web request a signed-in age and legal-capacity attestation before marketplace rules acceptance', () => {
  assert.match(mobile, /accessibilityRole="checkbox"/);
  assert.match(mobile, /session \? <RulesConsent key=\{session\.user\.id\}/);
  assert.match(mobile, /saved\?\.legal === true \|\| confirmed/);
  assert.match(mobile, /!saved \|\| !checked/);
  assert.match(mobile, /saveRulesAcceptance\(createRulesAcceptanceClient\(token\), saved\.legal, checked\)/);
  assert.match(acceptance, /if \(!confirmed\) throw/);
  assert.match(acceptance, /banana_accept_account_eligibility[\s\S]*p_age_confirmed: true[\s\S]*p_capacity_confirmed: true[\s\S]*legal\.data !== true[\s\S]*banana_accept_marketplace_rules/);
  assert.match(web, /banana_account_eligibility_accepted/);
  assert.match(web, /banana_accept_account_eligibility/);
  assert.match(web, /p_age_confirmed:true,p_capacity_confirmed:true/);
});
