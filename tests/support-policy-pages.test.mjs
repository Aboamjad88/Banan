import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../site/', import.meta.url));
for (const name of ['privacy.html', 'support.html', 'account-deletion.html', 'terms.html']) {
  test(name + ' is a local, script-free draft with valid navigation', () => {
    const html = readFileSync(resolve(dir, name), 'utf8');
    assert.match(html, /<!doctype html>/i);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /Content-Security-Policy/);
    assert.match(html, /Unpublished draft/i);
    assert.match(html, /Harun Warsame/);
    assert.match(html, /Bosaso, Somalia/);
    assert.match(html, /bananamarketplace015@gmail\.com/);
    assert.doesNotMatch(html, /<(script|iframe|form|img|base)\b|\son\w+\s*=/i);
    for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (target.startsWith('mailto:')) {
        assert.match(target, /^mailto:bananamarketplace015@gmail\.com\?/);
      } else {
        assert.match(target, /^[a-z-]+\.(html|css)$/);
        assert.ok(existsSync(resolve(dir, target)), target);
      }
    }
  });
}

test('privacy draft distinguishes verified production and staging facts from policy proposals', () => {
  const html = readFileSync(resolve(dir, 'privacy.html'), 'utf8');
  assert.match(html, /production Supabase project's primary database[\s\S]*South Asia \(Mumbai\), India/i);
  assert.match(html, /Banana-Test[\s\S]*US East \(Ohio\)/);
  assert.match(html, /Supabase Free organization[\s\S]*does not include automatic daily database backups/i);
  assert.match(html, /database backups do not include stored photo files/i);
  assert.match(html, /Retention targets; not yet enforced/i);
  assert.match(html, /within 30 calendar days/i);
  assert.match(html, /90 days afterward/i);
  assert.match(html, /expire encrypted copies within 30 days/i);
  assert.match(html, /owner-approved product minimum is 18/i);
  assert.match(html, /self-attestation, not independent age verification/i);
});

test('retention proposals preserve applicable decision-record requirements', () => {
  for (const name of ['privacy.html', 'account-deletion.html']) {
    const html = readFileSync(resolve(dir, name), 'utf8');
    assert.match(html, /where applicable/i);
    assert.match(html, /at least one year/i);
    assert.match(html, /decision.*directly affecting/i);
  }
});

test('approved retention targets are synchronized without claiming live enforcement', () => {
  const website = readFileSync(resolve(dir, 'privacy.html'), 'utf8');
  const native = readFileSync(resolve(dir, '../mobile/src/app/privacy.jsx'), 'utf8');
  const terms = readFileSync(resolve(dir, '../mobile/src/app/terms.jsx'), 'utf8');
  const deletion = readFileSync(resolve(dir, 'account-deletion.html'), 'utf8');
  const policy = readFileSync(resolve(dir, '../docs/privacy-policy-for-approval-20261216.md'), 'utf8');
  for (const text of [website, native, deletion, policy]) {
    assert.match(text, /owner approved/i);
    assert.match(text, /30 (calendar )?days/i);
    assert.match(text, /90 days/i);
    assert.match(text, /investigation or (?:legal requirement|law)/i);
    assert.match(text, /30.day/i);
    assert.match(text, /not (?:yet )?(?:active|enforced)|still require|before publication/i);
    assert.match(text, /completion notice|notifying|confirmation once deletion/i);
  }
  assert.match(terms, /not an active service commitment/i);
  assert.match(terms, /completion notice is planned/i);
});

test('backup drafts distinguish verified isolated snapshot recovery from unverified managed service recovery', () => {
  for (const name of ['privacy.html', '../mobile/src/app/privacy.jsx', '../docs/privacy-policy-for-approval-20261216.md', '../docs/store-privacy-disclosures.md']) {
    const text = readFileSync(resolve(dir, name), 'utf8');
    assert.match(text, /one-time encrypted backup of marketplace database records and original photos completed on December 21, 2026/i);
    assert.match(text, /private GitHub Actions workspace with a 30-day artifact retention setting/i);
    assert.match(text, /On December 22, 2026, a fresh encrypted snapshot was restored successfully in an isolated PostgreSQL database, with all 45 scoped tables and 12 original photos verified/i);
    assert.match(text, /Full managed Supabase service recovery remains unverified/i);
    assert.doesNotMatch(text, /Restoration has not yet been verified/i);
    assert.match(text, /no recurring backup schedule or recovery-time guarantee is in place/i);
    assert.match(text, /Backup-provider terms and cross-border processing require review before publication/i);
    assert.doesNotMatch(text, /no completed live database and photo backup/i);
  }
});

test('deletion operator draft separates receipt, completion, and actual notices', () => {
  const text = readFileSync(resolve(dir, '../docs/account-deletion-operation-draft.md'), 'utf8');
  assert.match(text, /not authorized for live use/i);
  assert.match(text, /fictional disposable[\s\S]*Banana-Test account/i);
  assert.match(text, /verified approval timestamp/i);
  assert.match(text, /banana_complete_account_deletion.*completion guard/s);
  assert.match(text, /received-request timestamp is not a completion receipt/i);
  assert.match(text, /Only after verified removal and successful completion recording/i);
  assert.match(text, /reapply required deletions/i);
  assert.match(text, /do not claim that all stored copies are erased/i);
});

test('privacy drafts cover account-specific unread markers without claiming read receipts', () => {
  for (const name of ['privacy.html', '../mobile/src/app/privacy.jsx', '../docs/privacy-policy-for-approval-20261216.md', '../docs/store-privacy-disclosures.md']) {
    const text = readFileSync(resolve(dir, name), 'utf8');
    assert.match(text, /unread-message count/i);
    assert.match(text, /account-specific read markers/i);
    assert.match(text, /not shown to other users as read receipts/i);
    assert.match(text, /associated message or account is deleted/i);
  }
});

test('Build 33 optional reviewed profile pictures are disclosed consistently in policy and support drafts', () => {
  for (const name of ['privacy.html', '../docs/privacy-policy-for-approval-20261216.md']) {
    const content = readFileSync(resolve(dir, name), 'utf8');
    assert.match(content, /Optional profile pictures are reduced to small JPEG thumbnails/i);
    assert.match(content, /Moderators review them/i);
    assert.match(content, /signed-in buyers and conversation partners where permitted/i);
    assert.match(content, /Pending pictures are not displayed to other ordinary users/i);
    assert.match(content, /replace or remove your picture in Account/i);
    assert.match(content, /replacement requires review again/i);
    assert.match(content, /not identity or age verification/i);
    assert.match(content, /Active thumbnails are deleted when the account is deleted/i);
    assert.match(content, /backup copies follow the proposed backup retention policy/i);
  }
  const support = readFileSync(resolve(dir, 'support.html'), 'utf8');
  assert.match(support, /optional profile picture from your photo library/i);
  assert.match(support, /Wait for moderator review/i);
  assert.match(support, /not identity or age verification/i);
  const deletion = readFileSync(resolve(dir, 'account-deletion.html'), 'utf8');
  assert.match(deletion, /without deleting the account/i);
  assert.match(deletion, /Account deletion also removes the active profile thumbnail/i);
});
