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
