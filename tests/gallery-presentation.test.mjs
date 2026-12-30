import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseCoverPhoto, fittedPhotoHeight, galleryIndex, galleryIndexAtOffset, gallerySwipeStep, viewerPhotoFrame } from '../mobile/src/galleryPresentation.js';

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
  assert.match(source, /useFocusEffect\(useCallback\(\(\) => \(\) => setExpanded\(false\)/);
  assert.match(source, /<Modal visible=\{expanded\}.*onRequestClose/);
  assert.match(source, /accessibilityViewIsModal/);
  assert.match(source, /accessibilityState=\{\{ selected: selected === index \}\}/);
  assert.match(source, /source=\{\{ uri: currentUrl, cache: 'reload' \}\}/);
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

test('compact gallery keeps accessible photo selection and full uncropped iOS zoom', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /horizontal pagingEnabled/);
  assert.match(source, /accessibilityLabel=\{t\("View full screen"\)\}/);
  assert.match(source, /minimumZoomScale=\{1\} maximumZoomScale=\{4\}/);
  assert.match(source, /pinchGestureEnabled/);
  assert.match(source, /uri: currentUrl, cache: 'reload' \}\} resizeMode="contain"/);
  assert.match(source, /status === 'ready' && listing && canReport && <Button variant="primary" title=\{t\("Message seller"\)\}/);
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

test('full-screen sizing fits landscape, portrait and square images without cropping', () => {
  assert.equal(fittedPhotoHeight(360, 600, 1200, 600), 180);
  assert.equal(fittedPhotoHeight(360, 600, 600, 1200), 600);
  assert.equal(fittedPhotoHeight(360, 600, 800, 800), 360);
  assert.equal(fittedPhotoHeight(360, 600, 0, 0), 600);
  assert.equal(fittedPhotoHeight(0, 600, 800, 800), 0);
});

test('full-screen swipe changes photos only for a clear single-finger horizontal gesture at original scale', () => {
  assert.equal(gallerySwipeStep(-100, 10, 1, false), 1);
  assert.equal(gallerySwipeStep(100, 10, 1, false), -1);
  for (const [x, y, zoom, multi] of [[20, 0, 1, false], [90, 90, 1, false], [-100, 0, 2, false], [-100, 0, 1, true], [NaN, 0, 1, false]]) {
    assert.equal(gallerySwipeStep(x, y, zoom, multi), 0);
  }
});

test('gallery protects pinch gestures, keeps visible navigation and uses high contrast status bar areas', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  assert.match(source, /statusBarStyle: 'dark'/);
  assert.match(source, /statusArea: \{ backgroundColor: '#fff'/);
  assert.match(source, /viewer: \{ flex: 1, backgroundColor: '#fff'/);
  assert.match(source, /onTouchCancel/);
  assert.match(source, /Math.max\(start.zoom, zoom.current\)/);
  assert.match(source, /touches.length > 1/);
  assert.match(source, /viewerPhotoFrame\(viewerSize.width, viewerSize.height, viewerNavHeight/);
  assert.match(source, /accessibilityLabel=\{t\("Previous photo"\)\}/);
  assert.match(source, /accessibilityLabel=\{t\("Next photo"\)\}/);
});

test('viewer fits the full original aspect ratio while reserving navigation space', () => {
  assert.deepEqual(viewerPhotoFrame(390, 700, 84, 1200, 600), { width: 366, height: 183 });
  assert.deepEqual(viewerPhotoFrame(390, 700, 84, 600, 1200), { width: 300, height: 600 });
  assert.deepEqual(viewerPhotoFrame(390, 700, 84, 800, 800), { width: 366, height: 366 });
  assert.deepEqual(viewerPhotoFrame(390, 90, 84, 800, 800), { width: 0, height: 0 });
  assert.deepEqual(viewerPhotoFrame(0, 700, 84, 800, 800), { width: 0, height: 0 });
});

test('full-screen image and signed thumbnail filmstrip form one compact group', () => {
  const source = readFileSync(new URL('../mobile/src/app/listings/[id].jsx', import.meta.url), 'utf8');
  const modal = source.split('<Modal visible={expanded}')[1].split('</Modal>')[0];
  assert.match(modal, /styles.viewerBody/);
  assert.match(modal, /styles.viewerPhotoFrame/);
  assert.match(modal, /styles.viewerNavigation/);
  assert.match(modal, /onLayout=\{event => setViewerNavHeight/);
  assert.match(modal, /styles.viewerThumbSelected/);
  assert.match(modal, /<Image source=\{\{ uri: url, cache: 'reload' \}\} resizeMode="contain"/);
  assert.match(modal, /accessibilityLabel=\{t\("Close photo gallery"\)\}/);
  assert.doesNotMatch(source, /viewerImageArea|viewerFooter/);
  assert.match(source, /viewerBody: \{ flex: 1, alignItems: 'center', justifyContent: 'center'/);
});
