import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const helper = html.match(/^function isBananaTestConfig\(config\)\{[^\n]*\}$/m);
assert.ok(helper, 'Marketplace must have a staging configuration guard');
const accepts = runInNewContext('(' + helper[0] + ')');
const url = 'https://cfusfmmlvifkfjymhexo.supabase.co';

test('web preview accepts the Banana-Test URL and a publishable key', () => {
  assert.equal(accepts({ url, anonKey: 'sb_publishable_test_key' }), true);
});

test('web preview rejects missing, production and privileged configurations', () => {
  for (const config of [
    null, {}, { url }, { url: url + '/', anonKey: 'sb_publishable_test_key' },
    { url: 'https://other.supabase.co', anonKey: 'sb_publishable_test_key' },
    { url, anonKey: 'sb_secret_test_key' }, { url, anonKey: 'eyJlegacy' },
    { url, anonKey: 'sb_publishable_test_key\nextra' },
  ]) assert.equal(accepts(config), false);
});

test('web startup requires local configuration before creating a client', () => {
  assert.match(html, /<script src="\.\/admin-config\.js"><\/script>/);
  assert.match(html, /CFG=window\.BANANA_ADMIN_CONFIG\|\|\{\}/);
  const guard = html.indexOf('if(!isBananaTestConfig(CFG)||!window.supabase)');
  const client = html.indexOf('window.supabase.createClient(CFG.url,CFG.anonKey)');
  assert.ok(guard >= 0 && client > guard);
  assert.doesNotMatch(html, /window\.BANANA_CONFIG\s*=/);
});

test('confirmation redirects to the current preview without query or fragment', () => {
  assert.match(html, /var SITE_URL=window\.location\.origin\+window\.location\.pathname;/);
  assert.match(html, /emailRedirectTo:SITE_URL/);
});
