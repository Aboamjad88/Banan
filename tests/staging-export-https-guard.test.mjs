import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const workflow = await readFile(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('Android export guard rejects HTTP even for the approved Supabase host', () => {
  const step = workflow.split('      - name: Reject unapproved Supabase project URLs in exported Android bundle\n')[1]
    ?.split(/\n      - name: /)[0];
  assert.ok(step, 'Android export URL isolation step is required');
  assert.match(step, /match\[0\]\.replace\(\/\\\\\/g, ''\)\.toLowerCase\(\)\.startsWith\('https:\/\/'\)/);
  assert.match(step, /host !== expected/);
  assert.match(step, /Insecure or unapproved Supabase project URL/);
});
