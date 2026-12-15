import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('saved listings use the same public visibility restrictions as browsing', async () => {
  for (const path of ['index.jsx', 'saved.jsx']) {
    const source = await readFile(new URL('../mobile/src/app/' + path, import.meta.url), 'utf8');
    for (const filter of [".eq('banana_published', true)", ".eq('banana_review_state', 'approved')", ".eq('hidden', false)"]) {
      assert(source.includes(filter), path + ' missing ' + filter);
    }
  }
});

test('saved listings clear stale results after a failed refresh', async () => {
  const source = await readFile(new URL('../mobile/src/app/saved.jsx', import.meta.url), 'utf8');
  assert.match(source, /catch\s*\{\s*if \(current\)\s*\{\s*setListings\(\[\]\)/);
});
