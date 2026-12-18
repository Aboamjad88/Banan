import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registrationAcceptance, TERMS_VERSION, PRIVACY_NOTICE_VERSION } from '../mobile/src/registrationEligibility.js';

test('registration cannot proceed without explicit age and terms acceptance', () => {
  assert.equal(registrationAcceptance(false), null);
  assert.equal(registrationAcceptance(undefined), null);
});

test('registration records only the self-attestation and notice versions, not birth or identity data', () => {
  const acceptedAt = new Date('2026-12-15T12:30:00.000Z');
  assert.deepEqual(registrationAcceptance(true, acceptedAt), {
    minimum_age_confirmed_at: '2026-12-15T12:30:00.000Z',
    minimum_age_confirmed: true,
    legal_capacity_confirmed: true,
    terms_version_accepted: TERMS_VERSION,
    privacy_notice_version_acknowledged: PRIVACY_NOTICE_VERSION,
  });
  assert.equal(TERMS_VERSION, '2026-12-15');
  assert.equal(PRIVACY_NOTICE_VERSION, '2026-12-15');
});

test('mobile and web signup require the age and Terms/Privacy attestation', () => {
  const mobile = readFileSync(new URL('../mobile/src/app/account.jsx', import.meta.url), 'utf8');
  const web = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const terms = readFileSync(new URL('../site/terms.html', import.meta.url), 'utf8');
  const privacy = readFileSync(new URL('../site/privacy.html', import.meta.url), 'utf8');
  assert.match(mobile, /accessibilityRole="checkbox"/);
  assert.match(mobile, /mode === 'signUp' && !legalAccepted/);
  assert.match(mobile, /registrationAcceptance\(legalAccepted\)/);
  assert.match(mobile, /href="\/terms"/);
  assert.match(mobile, /href="\/privacy"/);
  assert.match(web, /id="ageAndTerms" type="checkbox" required/);
  assert.match(web, /if\(up&&!document\.getElementById\('ageAndTerms'\)\.checked\)/);
  assert.match(web, /terms_version_accepted:'2026-12-15'/);
  assert.match(web, /minimum_age_confirmed_at:new Date\(\)\.toISOString\(\)/);
  assert.match(web, /minimum_age_confirmed:true,legal_capacity_confirmed:true/);
  assert.match(terms, /at least 18 years old and legally able to accept these terms/i);
  assert.match(terms, /higher age or additional consent/i);
  assert.match(privacy, /owner-approved product minimum is 18/i);
  assert.match(privacy, /does not collect date of birth or government ID/i);
});
