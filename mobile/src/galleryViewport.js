export const MAX_PHOTO_ZOOM = 4;

/** @typedef {{width: number, height: number}} Size */
/** @typedef {{x: number, y: number}} Point */
/** @typedef {{scale: number, x: number, y: number}} PhotoTransform */

/** @type {PhotoTransform} */
export const FIT_PHOTO = Object.freeze({ scale: 1, x: 0, y: 0 });

/** @param {Size} size */
function validSize(size) {
  return Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0;
}

/** @param {Size} viewport @param {Size} image */
export function fitPhoto(viewport, image) {
  if (!validSize(viewport)) return { width: 0, height: 0 };
  if (!validSize(image)) return viewport;
  const ratio = Math.min(viewport.width / image.width, viewport.height / image.height);
  return { width: image.width * ratio, height: image.height * ratio };
}

/** @param {number} value @param {number} min @param {number} max */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** @param {PhotoTransform} transform @param {Size} viewport @param {Size} fitted */
export function constrainPhoto(transform, viewport, fitted) {
  if (!validSize(viewport) || !validSize(fitted) || !Number.isFinite(transform.scale) ||
      !Number.isFinite(transform.x) || !Number.isFinite(transform.y)) return FIT_PHOTO;
  const scale = clamp(transform.scale, 1, MAX_PHOTO_ZOOM);
  if (scale === 1) return FIT_PHOTO;
  const maxX = Math.max(0, (fitted.width * scale - viewport.width) / 2);
  const maxY = Math.max(0, (fitted.height * scale - viewport.height) / 2);
  return { scale, x: maxX ? clamp(transform.x, -maxX, maxX) : 0, y: maxY ? clamp(transform.y, -maxY, maxY) : 0 };
}

/** Zoom around the fingers while allowing the pinch center to move.
 * @param {PhotoTransform} initial @param {number} scale @param {Point} start
 * @param {Point} end @param {Size} viewport @param {Size} fitted
 */
export function zoomPhotoAt(initial, scale, start, end, viewport, fitted) {
  if (!Number.isFinite(scale) || initial.scale <= 0) return FIT_PHOTO;
  const nextScale = clamp(scale, 1, MAX_PHOTO_ZOOM);
  const ratio = nextScale / initial.scale;
  const centerX = viewport.width / 2;
  const centerY = viewport.height / 2;
  return constrainPhoto({
    scale: nextScale,
    x: end.x - centerX - (start.x - centerX - initial.x) * ratio,
    y: end.y - centerY - (start.y - centerY - initial.y) * ratio,
  }, viewport, fitted);
}

/** @param {number} dx @param {number} dy */
export function photoSwipeStep(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.3) return 0;
  return dx < 0 ? 1 : -1;
}
