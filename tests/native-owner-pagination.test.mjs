import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { listingPage, pageRange } from '../mobile/src/marketplacePage.js';

test('owner pagination reads only fifty visible rows, with one lookahead, and no phantom pages', () => {
  for (const count of [0, 1, 49, 50, 51, 99, 100, 101]) {
    const rows = Array.from({ length: count }, (_, id) => id);
    const seen = [];
    for (let page = 0; page < Math.max(1, Math.ceil(count / 50)); page++) {
      const { start, end } = pageRange(page, 50);
      assert.equal(start, page * 50);
      assert.equal(end, start + 50);
      const result = listingPage(rows.slice(start, end + 1), 50);
      assert.ok(result.items.length <= 50);
      seen.push(...result.items);
      assert.equal(result.hasOlder, seen.length < count);
    }
    assert.deepEqual(seen, rows);
  }
});

test('owner screen limits lookahead to owner data and signs thumbnails for displayed page only', () => {
  const source = readFileSync(new URL('../mobile/src/app/my-listings.jsx', import.meta.url), 'utf8');
  assert.match(source, /pageRange\(page, ownerPageSize\)/);
  assert.match(source, /\.eq\('seller_id', userId\)\.eq\('banana_published', true\)/);
  assert.match(source, /loaded = result.items;\s*setItems\(loaded\.map\(item => \(\{ \.\.\.item, photoStatus: 'loading' \}\)\)\);\s*setHasOlder\(result.hasOlder\)/);
  assert.match(source, /\.in\('listing_id', loaded.map\(item => item.id\)\)/);
  assert.match(source, /setStatus\('loading'\);\s*\/\/ Repeated taps[^\n]*\n\s*setPage\(target\)/);
  assert.match(source, /hasOlder && status === 'ready'/);
  assert.match(source, /disabled=\{refreshing\} onPress=\{\(\) => changePage\(page - 1\)\}/);
  assert.match(source, /if \(refreshing \|\| target/);
  assert.match(source, /const hide = useCallback\(\(\) => \{ setItems\(\[\]\); setHasOlder\(false\)/);
});
