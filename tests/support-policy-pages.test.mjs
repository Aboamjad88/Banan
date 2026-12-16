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
  assert.match(html, /Proposed retention schedule; not yet enforced/i);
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
