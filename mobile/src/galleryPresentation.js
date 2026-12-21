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
