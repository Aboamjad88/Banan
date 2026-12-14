const pageSize = 30;

/** @param {number} page */
export function pageRange(page) {
  const start = page * pageSize;
  // Supabase includes the upper bound. Fetch one extra row to detect another page.
  return { start, end: start + pageSize };
}

/** @template T @param {T[]} rows */
export function listingPage(rows) {
  return { items: rows.slice(0, pageSize), hasOlder: rows.length > pageSize };
}
