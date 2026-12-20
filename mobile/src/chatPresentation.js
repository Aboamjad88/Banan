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

/** Filter only already-authorized local inbox rows, without mutating their order.
 * @template {{title: string, peerName?: string, last_text: string|null}} T
 * @param {T[]} items
 * @param {string} query
 */
export function filterInboxThreads(items, query) {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return items;
  return items.filter(item => [item.title, item.peerName, item.last_text].some(
    value => value?.toLocaleLowerCase().includes(term)
  ));
}

/** @param {string} name */
export function peerInitial(name) {
  return Array.from(name.trim())[0]?.toLocaleUpperCase() || '?';
}
