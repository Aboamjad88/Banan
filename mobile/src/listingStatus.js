/** @param {Pick<import('./backend').Listing, 'banana_review_state'|'sold'>} listing */
export function listingStatus(listing) {
  if (listing.banana_review_state === 'pending') return { label: 'Pending review', tone: 'pending' };
  if (listing.banana_review_state === 'rejected') return { label: 'Declined', tone: 'declined' };
  if (listing.banana_review_state !== 'approved') return { label: 'Unavailable', tone: 'neutral' };
  return listing.sold ? { label: 'Sold', tone: 'neutral' } : { label: 'Approved', tone: 'approved' };
}
