/** Format server timestamps in the device's locale, without inventing dates.
 * @param {string|null|undefined} value
 * @param {Date} [now]
 */
export function messageTime(value, now = new Date()) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return time;
  return date.toLocaleDateString([], {
    month: 'short', day: 'numeric', ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  }) + ' · ' + time;
}

/** @template T @param {T[]} older @param {T[]} recent */
export function newestFirst(older, recent) {
  return [...older, ...recent].reverse();
}
