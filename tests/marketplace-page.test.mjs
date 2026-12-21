import assert from 'node:assert/strict';
import test from 'node:test';
import { browseEmptyMessage, hasBrowseFilters, listingPage, pageRange } from '../mobile/src/marketplacePage.js';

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

test('browse filters distinguish blank searches from active search, city, category and availability', () => {
  const defaults = { query: '   ', city: '', category: '', availableOnly: false };
  assert.equal(hasBrowseFilters(defaults), false);
  for (const changes of [{query: 'phone'}, {city: 'Bosaso'}, {category: 'Electronics'}, {availableOnly: true}]) {
    assert.equal(hasBrowseFilters({ ...defaults, ...changes }), true);
  }
});

test('empty page explains whether to reset filters, refresh or recover from stale pagination', () => {
  assert.match(browseEmptyMessage(false, 0).title, /No listings yet/);
  assert.match(browseEmptyMessage(true, 0).description, /clearing filters/);
  for (const filtered of [false, true]) {
    assert.match(browseEmptyMessage(filtered, 1).description, /first page/);
  }
});
