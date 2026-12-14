import assert from 'node:assert/strict';
import test from 'node:test';
import { listingPage, pageRange } from '../mobile/src/marketplacePage.js';

test('marketplace pages include each listing once and stop on exact boundaries', () => {
  for (const count of [0, 1, 29, 30, 31, 60, 61]) {
    const rows = Array.from({ length: count }, (_, id) => id);
    const seen = [];
    for (let page = 0; page < Math.max(1, Math.ceil(count / 30)); page++) {
      const { start, end } = pageRange(page);
      const result = listingPage(rows.slice(start, end + 1));
      seen.push(...result.items);
      assert.equal(result.hasOlder, seen.length < count);
    }
    assert.deepEqual(seen, rows);
  }
});
