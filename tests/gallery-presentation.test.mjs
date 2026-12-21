import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseCoverPhoto, galleryIndex, galleryIndexAtOffset } from '../mobile/src/galleryPresentation.js';

test('gallery navigation clamps to actual signed image count', () => {
  assert.equal(galleryIndex(-1, 4), 0);
  assert.equal(galleryIndex(2, 4), 2);
  assert.equal(galleryIndex(4, 4), 3);
  assert.equal(galleryIndex(3, 1), 0);
  assert.equal(galleryIndex(3, 0), 0);
  assert.equal(galleryIndex(NaN, 4), 0);
});
test('gallery paging handles overscroll and unmeasured widths', () => {
  assert.equal(galleryIndexAtOffset(630, 320, 4), 2);
  assert.equal(galleryIndexAtOffset(-100, 320, 4), 0);
  assert.equal(galleryIndexAtOffset(1800, 320, 4), 3);
  assert.equal(galleryIndexAtOffset(300, 0, 4), 0);
  assert.equal(galleryIndexAtOffset(Infinity, 320, 4), 0);
});
test('gallery viewer is dismissible, focus scoped, and shares private signed photo URLs', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  const viewer = readFileSync(new URL('../mobile/src/PhotoViewer.jsx', import.meta.url), 'utf8');
  assert.match(source, /useFocusEffect\(useCallback\(\(\) => \(\) => setExpanded\(false\)/);
  assert.match(source, /<PhotoViewer visible=\{expanded\} urls=\{urls\} selected=\{selected\}/);
  assert.match(viewer, /<Modal visible=\{visible\}.*onRequestClose/);
  assert.match(viewer, /accessibilityViewIsModal/);
  assert.match(source, /accessibilityState=\{\{ selected: selected === index \}\}/);
  assert.match(viewer, /source=\{\{ uri: url, cache: 'reload' \}\}/);
  assert.match(source, /const currentUrl = urls\[selected\]/);
});

test('choosing a new cover preserves all four photos and relative order of other photos', () => {
  const photos = Object.freeze(['first', 'second', 'third', 'fourth']);
  assert.deepEqual(chooseCoverPhoto(photos, 2), ['third', 'first', 'second', 'fourth']);
  assert.deepEqual(chooseCoverPhoto(photos, 3), ['fourth', 'first', 'second', 'third']);
  assert.deepEqual(photos, ['first', 'second', 'third', 'fourth']);
  for (const index of [-1, 0, 4, 1.5, NaN]) assert.equal(chooseCoverPhoto(photos, index), photos);
  assert.deepEqual(chooseCoverPhoto([], 1), []);
});

test('sell form makes the cover visible and changes upload order without allowing changes during publication', () => {
  const source = readFileSync(new URL('../mobile/src/app/sell.jsx', import.meta.url), 'utf8');
  assert.match(source, /Cover photo/);
  assert.match(source, /accessibilityLabel=\{`Make photo \$\{index \+ 1\} the cover`\}/);
  assert.match(source, /disabled=\{formLocked\}\s*onPress=\{\(\) => setPhotos\(previous => chooseCoverPhoto\(previous, index\)\)\}/);
  assert.match(source, /for \(const photo of photos\)/);
});

test('premium detail uses the original Banana artwork and approved slogan', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /import bananaLogo from '\.\.\/\.\.\/\.\.\/assets\/banana-marketplace-icon\.png'/);
  assert.match(source, /<Image source=\{bananaLogo\}/);
  assert.match(source, /Save Money\. Make Money\./);
  assert.match(source, /headerShown: false/);
});

test('compact gallery keeps accessible photo selection and full uncropped zoom', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  const viewer = readFileSync(new URL('../mobile/src/PhotoViewer.jsx', import.meta.url), 'utf8');
  assert.match(source, /horizontal pagingEnabled/);
  assert.match(source, /accessibilityLabel="View full screen"/);
  assert.match(viewer, /onStartShouldSetResponder/);
  assert.match(viewer, /zoomPhotoAt\(/);
  assert.match(viewer, /resizeMode="contain"/);
  assert.match(viewer, /accessibilityState=\{\{ selected: selected === index \}\}/);
  assert.match(source, /status === 'ready' && listing && canReport && <Button variant="primary" title="Message seller"/);
});

test('detail gallery preserves the complete original aspect ratio without covering the product', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /uri: url, cache: 'reload' \}\} style=\{styles.photoImage\} resizeMode="contain"/);
  assert.doesNotMatch(source, /resizeMode="(?:cover|stretch)"/);
  assert.match(source, /height: Math.min\(width, 420\)/);
  assert.match(source, /<\/ScrollView>\}\s*\{width > 0 && <View style=\{styles.galleryToolbar\}>/);
  assert.doesNotMatch(source, /photoOverlay/);
  assert.doesNotMatch(source, /gallery: \{[^}]*borderWidth/);
  assert.match(source, /dotTarget: \{ width: 44, height: 44/);
});
