import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('mobile environment template contains only public, empty Supabase configuration', async () => {
  const template = await read('../mobile/.env.example');
  const entries = template.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  assert.deepEqual(entries.sort(), [
    'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=',
    'EXPO_PUBLIC_SUPABASE_URL=',
  ]);
});

test('mobile gitignore excludes real environment files but retains the template', async () => {
  const ignore = await read('../mobile/.gitignore');
  const lines = ignore.split(/\r?\n/).map((line) => line.trim());
  for (const rule of ['.env', '.env.*', '!.env.example']) {
    assert.ok(lines.includes(rule), `Missing environment ignore rule: ${rule}`);
  }
  assert.ok(lines.indexOf('!.env.example') > lines.indexOf('.env.*'),
    'The template exception must follow the wildcard exclusion');
});

test('mobile client uses only public Supabase credentials, never service-role credentials', async () => {
  const backend = await read('../mobile/src/backend.js');
  assert.match(backend, /process\.env\.EXPO_PUBLIC_SUPABASE_URL/);
  assert.match(backend, /process\.env\.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.doesNotMatch(backend, /(?:SERVICE_ROLE|SECRET_KEY|SUPABASE_SERVICE_KEY)/i);
  assert.match(backend, /url && key \? createClient\(/);
});
