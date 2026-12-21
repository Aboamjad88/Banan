// Keep product detail sharp while bounding upload dimensions on mobile networks.
export const LISTING_PHOTO_MAX_EDGE = 2048;
export const LISTING_PHOTO_JPEG_QUALITY = 0.88;

/**
 * Resize only oversized images, using one dimension to preserve the aspect ratio.
 * @param {number} width @param {number} height
 * @returns {{width: number} | {height: number} | null}
 */
export function listingPhotoResize(width, height) {
  if (![width, height].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error('Invalid listing photo dimensions');
  }
  if (Math.max(width, height) <= LISTING_PHOTO_MAX_EDGE) return null;
  return width >= height ? { width: LISTING_PHOTO_MAX_EDGE } : { height: LISTING_PHOTO_MAX_EDGE };
}
