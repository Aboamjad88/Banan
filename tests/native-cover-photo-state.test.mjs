import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyCoverPhoto, coverPhotoLabel } from '../mobile/src/coverPhoto.js';

test('a missing cover is different from a denied or failed photo URL', () => {
  const covers = new Map([['failed', undefined], ['working', 'signed-cover']]);
  assert.deepEqual(classifyCoverPhoto(covers, 'absent'), { photoStatus: 'missing' });
  assert.deepEqual(classifyCoverPhoto(covers, 'failed'), { photoStatus: 'unavailable' });
  assert.deepEqual(classifyCoverPhoto(covers, 'working'), { photoStatus: 'ready', thumbnail: 'signed-cover' });
});

test('photo states give accurate user feedback without leaking URLs', () => {
  assert.equal(coverPhotoLabel('loading'), 'Loading photo…');
  assert.equal(coverPhotoLabel('missing'), 'No photo');
  assert.equal(coverPhotoLabel('unavailable'), 'Photo unavailable');
  assert.equal(coverPhotoLabel('ready', true), 'Photo unavailable');
});

for (const [screen, guard] of [['index', 'current'], ['my-listings', 'valid()']]) {
  test(screen + ' sets pending photo state, exposes request failure and preserves privacy guard', () => {
    const source = readFileSync(new URL('../mobile/src/app/' + screen + '.jsx', import.meta.url), 'utf8');
    assert.match(source, /photoStatus: 'loading'/);
    assert.match(source, /if \(photos\.error\) throw photos\.error/);
    assert.match(source, /classifyCoverPhoto\(thumbnails, item.id\)/);
    assert.ok(source.includes("if (" + guard + ") setItems(loaded.map(item => ({ ...item, photoStatus: 'unavailable' })))"));
    assert.match(source, /coverPhotoLabel\(photoStatus/);
    assert.match(source, /onRefresh=/);
  });
}
