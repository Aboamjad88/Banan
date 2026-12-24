import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const loadJson = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const metadata = loadJson('../release/ios-app-store-draft.json');
const app = loadJson('../mobile/app.json').expo;
const gates = [
  'territoriesVerified', 'signedProductionBuildVerified', 'productionBackendVerified',
  'reviewerAccountVerified', 'legalApproved', 'ageRatingQuestionnaireCompleted',
  'appPrivacyDeclarationsCompleted', 'screenshotsApproved', 'ownerSubmissionApproved',
];

test('store draft matches production app name, version and identifier', () => {
  assert.equal(metadata.appName, app.name);
  assert.equal(metadata.version, app.version);
  assert.equal(metadata.productionBundleIdentifier, app.ios.bundleIdentifier);
  assert.doesNotMatch(metadata.productionBundleIdentifier, /beta|staging|testflight/i);
});
test('Apple metadata character and UTF-8 byte limits are satisfied', () => {
  assert.ok(metadata.appName.length >= 2 && metadata.appName.length <= 30);
  assert.ok(metadata.subtitle.length > 0 && metadata.subtitle.length <= 30);
  assert.ok(metadata.promotionalText.length <= 170);
  assert.ok(metadata.description.length > 0 && metadata.description.length <= 4000);
  assert.ok(Buffer.byteLength(metadata.keywords, 'utf8') <= 100);
  assert.ok(Buffer.byteLength(metadata.reviewerNotesDraft, 'utf8') <= 4000);
  const words = metadata.keywords.split(',').map(word => word.trim().toLowerCase());
  assert.ok(words.every(word => word.length > 2));
  assert.equal(new Set(words).size, words.length);
  assert.ok(words.every(word => !metadata.appName.toLowerCase().split(' ').includes(word)));
});
test('draft remains free and manual release only', () => {
  assert.equal(metadata.proposedPrice, 'Free');
  assert.equal(metadata.releaseOption, 'manual');
  assert.equal(metadata.status, 'draft-not-for-submission');
});
test('unverified launch gates are not falsely represented as approved', () => {
  for (const gate of gates) assert.equal(metadata[gate], false, gate);
  assert.equal(metadata.supportUrl, null);
  assert.equal(metadata.privacyPolicyUrl, null);
});
test('review plan does not include credentials, real users, or a staging backend URL', () => {
  assert.deepEqual(metadata.reviewerAccountPlan.length, 3);
  const contents = JSON.stringify(metadata);
  assert.doesNotMatch(contents, /@gmail\.com|sb_publishable|supabase\.co|EXPO_TOKEN|PASSWORD\s*[:=]|sk_live/i);
  assert.match(metadata.reviewerNotesDraft, /dedicated ordinary reviewer credentials/);
  assert.match(metadata.reviewerNotesDraft, /separate disposable eligible reviewer account/);
  assert.match(metadata.reviewerNotesDraft, /Pending moderation/i);
});
test('planned screenshots exclude personal data and use fictional listings', () => {
  assert.equal(metadata.screenshotPlan.length, 5);
  assert.ok(metadata.screenshotPlan.every(x => /fictional|dedicated/i.test(x) || /listing detail/i.test(x)));
});

test('store copy describes city filters and approval accurately', () => {
  const browse = readFileSync(new URL('../mobile/src/app/index.jsx', import.meta.url), 'utf8');
  const sell = readFileSync(new URL('../mobile/src/app/sell.jsx', import.meta.url), 'utf8');
  assert.match(browse, /banana_review_state', 'approved'/);
  assert.ok(sell.includes('Price (USD)'));
  assert.match(metadata.description, /Browse after approval/);
  assert.doesNotMatch(metadata.promotionalText, /near you/i);
  assert.match(metadata.reviewerNotesDraft, /separate ordinary seller account/);
});


test('Build 33 draft covers optional profile photos without claiming identity verification', () => {
  const privacy = readFileSync(new URL('../docs/store-privacy-disclosures.md', import.meta.url), 'utf8');
  assert.match(metadata.description, /optional profile picture/);
  assert.match(metadata.reviewerNotesDraft, /not identity or age verification/);
  assert.match(metadata.reviewerNotesDraft, /fictional non-personal image/);
  assert.match(metadata.reviewerNotesDraft, /Do not use actual personal photographs/);
  assert.match(privacy, /Optional profile photo, review state and revision/);
  assert.match(privacy, /optional reviewed profile-photo thumbnails/);
  assert.match(privacy, /not verified production practice/);
});

test('reviewer can exercise core functions without privileged access or deleting their primary account', () => {
  assert.match(metadata.reviewerNotesDraft, /approval or a second sign-in is not required to send a message/);
  assert.match(metadata.reviewerNotesDraft, /approved example is already available/);
  assert.match(metadata.reviewerNotesDraft, /no moderator credentials will be supplied/);
  assert.match(metadata.reviewerNotesDraft, /not the primary reviewer account/);
  assert.match(metadata.reviewerNotesDraft, /review operator will process the request/);
  assert.ok(metadata.reviewerAccountPlan.every(x => /ordinary/.test(x)));
  assert.equal(metadata.reviewerAccountVerified, false);
});
