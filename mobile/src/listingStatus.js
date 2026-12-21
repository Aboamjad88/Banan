/** @param {Pick<import('./backend').Listing, 'banana_review_state'|'sold'>} listing */
export function listingStatus(listing) {
  if (listing.banana_review_state === 'pending') return { label: 'Pending review', tone: 'pending' };
  if (listing.banana_review_state === 'rejected') return { label: 'Declined', tone: 'declined' };
  if (listing.banana_review_state !== 'approved') return { label: 'Unavailable', tone: 'neutral' };
  return listing.sold ? { label: 'Sold', tone: 'neutral' } : { label: 'Approved', tone: 'approved' };
}

/** @param {Pick<import('./backend').Listing, 'banana_review_state'|'sold'>} listing */
export function sellerReviewMessage(listing) {
  const availability = listing.sold ? 'Marked sold.' : 'Not marked sold.';
  switch (listing.banana_review_state) {
    case 'pending':
      return availability + ' Buyers cannot see this listing until it is approved.';
    case 'rejected':
      return availability + ' Buyers cannot see this listing. Edit it to request another review.';
    case 'approved':
      return listing.sold ? 'Marked sold. Buyers may still see it as sold.' : null;
    default:
      return availability + ' Review status is unavailable. Refresh the listing to check again.';
  }
}
