import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const source = path => readFileSync(new URL(path, root), 'utf8');
const contactCode = source('mobile/src/supportContact.js');
const { SUPPORT_EMAIL, SUPPORT_MAILTO, openSupportComposer } =
  await import('data:text/javascript;base64,' + Buffer.from(contactCode).toString('base64'));

test('support contact matches owner-approved address and static composer destination', () => {
  assert.equal(SUPPORT_EMAIL, 'bananamarketplace015@gmail.com');
  assert.equal(SUPPORT_MAILTO, 'mailto:bananamarketplace015@gmail.com?subject=Banana%20Marketplace%20support');
});
test('opening composer is explicit, opens only the static URL and never sends mail', async () => {
  let calls = [];
  assert.deepEqual(calls, []);
  assert.equal(await openSupportComposer(async url => { calls.push(url); }), true);
  assert.deepEqual(calls, [SUPPORT_MAILTO]);
  assert.doesNotMatch(SUPPORT_MAILTO, /(?:body|bcc|cc)=/i);
});
test('cannot open a mail app or throw sensitive native errors into UI', async () => {
  assert.equal(await openSupportComposer(async () => { throw Error('synthetic private error'); }), false);
  assert.equal(await openSupportComposer(() => { throw Error('synthetic URL failure'); }), false);
});
test('support contact is visible independent of the backend or session', () => {
  const account=source('mobile/src/app/account.jsx');
  assert.match(account, /\{status \? <Text accessibilityRole="alert">\{t\(status\)\}<\/Text> : null\}\s*<Button title=\{t\("Help & support"\)\} disabled=\{busy\} onPress=\{\(\) => router\.push\('\/support'\)\} \/>/);
  const screen=source('mobile/src/app/support.jsx');
  assert.doesNotMatch(screen, /import.*(?:backend|useSession)|\bfetch\(|\.rpc\(/);
  assert.match(screen, /<Text selectable[^>]+>\{SUPPORT_EMAIL\}<\/Text>/);
  assert.match(screen, /title=\{t\("Open email app"\)\} disabled=\{busy\} onPress=\{contact\}/);
  assert.match(screen, /if \(!opened\) setNotice\('Could not open an email app/);
  assert.match(screen, /accessibilityRole="alert"/);
  assert.match(screen, /Do not share your password, verification codes/);
  assert.match(screen, /if \(pending\.current\) return/);
});
test('support links are local and account deletion remains initiated within Account', () => {
  const screen=source('mobile/src/app/support.jsx');
  assert.deepEqual([...screen.matchAll(/href="([^"]+)"/g)].map(x=>x[1]), ['/account','/rules','/privacy','/terms','/licenses']);
  assert.match(screen, /When signed in, use Account → Request account deletion/);
  assert.match(source('mobile/src/app/rules.jsx'), /href="\/support"/);
  assert.match(source('mobile/src/app/_layout.jsx'), /name="support" options=\{\{ title: t\("Help & support"\) \}\}/);
  assert.match(JSON.parse(source('release/ios-app-store-draft.json')).reviewerNotesDraft, /Help & support \(also accessible when signed out\)/);
});
