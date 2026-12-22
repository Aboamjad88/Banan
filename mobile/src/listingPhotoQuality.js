// Keep product detail sharp while bounding upload dimensions and actual JPEG
// bytes. Production's verified Photos bucket cap is 1 MiB; apply the same
// conservative limit in staging without raising any backend limit.
export const LISTING_PHOTO_MAX_EDGE = 2048;
export const LISTING_PHOTO_JPEG_QUALITY = 0.88;
export const LISTING_PHOTO_MAX_BYTES = 1024 * 1024;

/** @typedef {{width: number} | {height: number} | null} PhotoResize */

/**
 * Resize only oversized images, using one dimension to preserve aspect ratio.
 * @param {number} width @param {number} height @param {number} [maxEdge]
 * @returns {PhotoResize}
 */
export function listingPhotoResize(width, height, maxEdge = LISTING_PHOTO_MAX_EDGE) {
  if (![width, height].every(value => Number.isFinite(value) && value > 0)
      || !Number.isSafeInteger(maxEdge) || maxEdge < 1 || maxEdge > LISTING_PHOTO_MAX_EDGE) {
    throw new Error('Invalid listing photo dimensions');
  }
  if (Math.max(width, height) <= maxEdge) return null;
  return width >= height ? { width: maxEdge } : { height: maxEdge };
}

/** @param {unknown} bytes */
export function hasListingJpegSignature(bytes) {
  if (!(bytes instanceof ArrayBuffer)) return false;
  const view = new Uint8Array(bytes);
  return view.length >= 5 && view[0] === 0xff && view[1] === 0xd8 &&
    view[2] === 0xff && view[view.length - 2] === 0xff && view[view.length - 1] === 0xd9;
}

export class ListingPhotoPreparationError extends Error {}

/**
 * Try the existing best-quality setting first; shrink only as needed.
 * Each attempt encodes from the original selected photo, not a lossy
 * intermediate result. Never upload an oversized or invalid JPEG.
 * @param {number} width @param {number} height
 * @param {(resize: PhotoResize, quality: number) => Promise<ArrayBuffer>} encode
 * @param {() => boolean} [isActive]
 * @returns {Promise<ArrayBuffer|null>} null if the screen was dismissed
 */
export async function prepareListingPhoto(width, height, encode, isActive = () => true) {
  const attempts = [
    { edge: LISTING_PHOTO_MAX_EDGE, quality: LISTING_PHOTO_JPEG_QUALITY },
    { edge: 2048, quality: 0.75 },
    { edge: 1600, quality: 0.72 },
    { edge: 1280, quality: 0.68 },
    { edge: 1024, quality: 0.64 },
    { edge: 768, quality: 0.60 },
  ];
  for (const { edge, quality } of attempts) {
    if (!isActive()) return null;
    let bytes;
    try {
      bytes = await encode(listingPhotoResize(width, height, edge), quality);
    } catch {
      if (!isActive()) return null;
      throw new ListingPhotoPreparationError('Could not prepare a photo. Select a different clear photo and try again.');
    }
    if (!isActive()) return null;
    if (!hasListingJpegSignature(bytes)) {
      throw new ListingPhotoPreparationError('Could not prepare a JPEG photo. Select a different clear photo and try again.');
    }
    if (bytes.byteLength <= LISTING_PHOTO_MAX_BYTES) return bytes;
  }
  throw new ListingPhotoPreparationError('A photo is still too large to upload. Select a different clear photo and try again.');
}
