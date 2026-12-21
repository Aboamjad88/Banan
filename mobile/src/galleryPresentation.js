// Keep visible photo selection within the signed-photo array.
/** @param {number} index @param {number} count */
export function galleryIndex(index, count) {
  if (!Number.isFinite(index) || !Number.isInteger(count) || count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(index)));
}

/** @param {number} offset @param {number} width @param {number} count */
export function galleryIndexAtOffset(offset, width, count) {
  if (!Number.isFinite(width) || width <= 0) return 0;
  return galleryIndex(offset / width, count);
}

// Keep every selected photo; only its upload/gallery position changes.
/** @template T @param {T[]} photos @param {number} index */
export function chooseCoverPhoto(photos, index) {
  if (!Number.isInteger(index) || index <= 0 || index >= photos.length) return photos;
  return [photos[index], ...photos.slice(0, index), ...photos.slice(index + 1)];
}

// Fit the original photo inside the viewer without stretching or cropping.
/** @param {number} width @param {number} height @param {number} photoWidth @param {number} photoHeight */
export function fittedPhotoHeight(width, height, photoWidth, photoHeight) {
  if (![width, height].every(value => Number.isFinite(value) && value > 0)) return 0;
  if (![photoWidth, photoHeight].every(value => Number.isFinite(value) && value > 0)) return height;
  return Math.min(height, width * photoHeight / photoWidth);
}

// A pinch, zoomed pan, tap or vertical gesture must never switch the photo.
/** @param {number} dx @param {number} dy @param {number} zoom @param {boolean} multiTouch */
export function gallerySwipeStep(dx, dy, zoom, multiTouch) {
  if (multiTouch || ![dx, dy, zoom].every(Number.isFinite) || zoom > 1.01 || zoom < 0.99) return 0;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
