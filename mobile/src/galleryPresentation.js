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
