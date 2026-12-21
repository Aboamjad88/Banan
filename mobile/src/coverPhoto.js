/** @typedef {'loading' | 'missing' | 'unavailable' | 'ready'} CoverPhotoStatus */
/** @typedef {{photoStatus: CoverPhotoStatus, thumbnail?: string}} CoverPhoto */

/** @param {Map<string, string | undefined>} thumbnails @param {string} listingId @returns {CoverPhoto} */
export function classifyCoverPhoto(thumbnails, listingId) {
  if (!thumbnails.has(listingId)) return { photoStatus: 'missing' };
  const thumbnail = thumbnails.get(listingId);
  return thumbnail ? { photoStatus: 'ready', thumbnail } : { photoStatus: 'unavailable' };
}

/** @param {CoverPhotoStatus} status @param {boolean} [failed] */
export function coverPhotoLabel(status, failed = false) {
  if (failed || status === 'unavailable' || status === 'ready') return 'Photo unavailable';
  if (status === 'loading') return 'Loading photo…';
  return 'No photo';
}
