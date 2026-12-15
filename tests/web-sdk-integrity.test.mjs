import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const url = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
const integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('credential-handling web pages use the same pinned Supabase SDK and SRI', async () => {
  for (const path of ['index.html', 'delete-account.html', 'admin.html']) {
    const html = await read(path);
    const tags = [...html.matchAll(/<script\b[^>]*\bsrc=["'][^"']*supabase-js[^"']*["'][^>]*>/gi)]
      .map(match => match[0]);
    assert.equal(tags.length, 1, path);
    assert.ok(tags[0].includes('src="' + url + '"'), path);
    assert.ok(tags[0].includes('integrity="' + integrity + '"'), path);
    assert.ok(tags[0].includes('crossorigin="anonymous"'), path);
    assert.doesNotMatch(html, /document\.write\([^\n]*supabase-js/i, path);
  }
});

test('web SDK version matches the locked mobile SDK version', async () => {
  const lock = JSON.parse(await read('mobile/package-lock.json'));
  assert.equal(lock.packages['node_modules/@supabase/supabase-js'].version, '2.120.0');
});
