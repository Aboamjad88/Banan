const defaultPageSize = 30;

/** @param {number} page @param {number} [pageSize] */
export function pageRange(page, pageSize = defaultPageSize) {
  const start = page * pageSize;
  // Supabase includes the upper bound. Fetch one extra row to detect another page.
  return { start, end: start + pageSize };
}

/** @template T @param {T[]} rows @param {number} [pageSize] */
export function listingPage(rows, pageSize = defaultPageSize) {
  return { items: rows.slice(0, pageSize), hasOlder: rows.length > pageSize };
}

/** @param {{query:string, city:string, category:string, availableOnly:boolean}} filters */
export function hasBrowseFilters({ query, city, category, availableOnly }) {
  return Boolean(query.trim() || city || category || availableOnly);
}

/** @param {boolean} filtered @param {number} page */
export function browseEmptyMessage(filtered, page) {
  if (page > 0) return {
    title: 'No more listings on this page',
    description: 'Listings may have changed. Return to the first page to see current results.',
  };
  if (filtered) return {
    title: 'No matching listings',
    description: 'Try clearing filters or searching for a different item.',
  };
  return {
    title: 'No listings yet',
    description: 'Check back later for new listings.',
  };
}
