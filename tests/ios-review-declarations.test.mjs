import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const draft = source('release/ios-review-declarations-draft.md');
const screen = source('mobile/src/app/support.jsx');
const web = source('site/support.html');

test('review draft includes all current Step 1 feature fields and leaves uncertain declarations unresolved', () => {
  for (const field of ['Parental Controls','Age Assurance','Unrestricted Web Access','User-Generated Content','Social Media','Social Media Disabled for Users Under 13','Messaging and Chat','Shared Location','Advertising']) {
    assert.ok(draft.includes('| ' + field + ' |'), field);
  }
  assert.match(draft, /Age Assurance \| Needs clarification/);
  assert.match(draft, /Shared Location \| Review/);
  assert.match(draft, /Social Media Disabled for Users Under 13 \| No if applicable/);
  assert.match(draft, /do not infer that each answer is\s+None/);
  assert.match(draft, /higher age-rating override/);
  assert.match(draft, /No rating calculated or saved/);
});

test('review draft does not certify rights or completed gate status', () => {
  assert.match(draft, /Do not certify Yes until ownership\/permission is verified/);
  assert.match(draft, /Do not silently change the current terms version/);
  assert.match(draft, /not active terms/);
  const metadata = JSON.parse(source('release/ios-app-store-draft.json'));
  for (const field of ['legalApproved','ageRatingQuestionnaireCompleted','appPrivacyDeclarationsCompleted','signedProductionBuildVerified','ownerSubmissionApproved']) assert.equal(metadata[field], false);
});

test('rights reporting instructions available in signed-out native and draft web support', () => {
  for (const content of [screen,web]) {
    assert.match(content, /Report an unauthorized photo or listing/);
    assert.match(content, /listing title and city/);
    assert.match(content, /brief explanation of what belongs to you/);
    assert.match(content, /Do not include passwords, private conversations or identity documents in your first message/);
  }
  assert.doesNotMatch(screen, /import.*(?:backend|useSession)|\bfetch\(|\.rpc\(/);
  assert.match(screen, /<Text selectable[^>]+>\{SUPPORT_EMAIL\}<\/Text>/);
  assert.match(web, /Unpublished draft/);
  assert.match(web, /mailto:bananamarketplace015@gmail\.com\?subject=Banana%20Marketplace%20support/);
  assert.doesNotMatch(web, /<(?:form|script|iframe)\b/i);
});

test('current app source supports chat, user listings and self-declaration but not independent age verification', () => {
  assert.match(source('mobile/src/app/rules.jsx'), /self-attestation; the app does not independently verify age/);
  assert.match(source('mobile/src/app/index.jsx'), /client\.from\('listings'\)/);
  assert.match(source('mobile/src/app/chat/[id].jsx'), /await sendChatMessage/);
  assert.match(source('mobile/src/app/_layout.jsx'), /name="support"/);
  assert.match(source('mobile/src/app/privacy.jsx'), /does not collect date of birth or government ID/);
});
