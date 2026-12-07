import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../mobile/', import.meta.url));
const ignored = new Set(['node_modules', '.expo', '.git', 'dist', 'build', '.next']);
const sourceExtensions = /\.(?:js|jsx|ts|tsx|json)$/i;

function sourceFiles(directory) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...sourceFiles(path));
    else if (entry.isFile() && sourceExtensions.test(entry.name) && entry.name !== 'package-lock.json')
      found.push(path);
  }
  return found;
}

function findEmbeddedPrivilegedCredentials(content) {
  const findings = [];
  // Supabase legacy service_role JWTs must never be shipped to clients.
  for (const match of content.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)) {
    try {
      const payload = JSON.parse(Buffer.from(match[0].split('.')[1], 'base64url').toString('utf8'));
      if (payload.role === 'service_role' || payload.role === 'supabase_admin') findings.push('privileged JWT');
    } catch { /* Non-JWT strings are not credentials. */ }
  }
  // New Supabase secret API keys also grant elevated access.
  if (/sb_secret_[A-Za-z0-9_-]{12,}/.test(content)) findings.push('Supabase secret API key');
  return findings;
}

test('credential detector rejects privileged Supabase keys', () => {
  const token = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url'), 'signature'].join('.');
  assert.deepEqual(findEmbeddedPrivilegedCredentials(token), ['privileged JWT']);
  assert.deepEqual(findEmbeddedPrivilegedCredentials('sb_secret_abcdefghijklmnopqrstuvwxyz'), ['Supabase secret API key']);
  assert.deepEqual(findEmbeddedPrivilegedCredentials('sb_publishable_abcdefghijklmnopqrstuvwxyz'), []);
});

test('mobile source contains no embedded privileged Supabase credentials', () => {
  const failures = [];
  for (const file of sourceFiles(root)) {
    const findings = findEmbeddedPrivilegedCredentials(readFileSync(file, 'utf8'));
    if (findings.length) failures.push(`${relative(root, file)}: ${findings.join(', ')}`);
  }
  assert.deepEqual(failures, [], 'Privileged credentials must not be embedded in a mobile bundle');
});
