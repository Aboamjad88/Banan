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

/** Derive the other participant from an authorized row; never guess from a listing.
 * @param {{buyer_id: string, seller_id: string}} chat
 * @param {string} userId
 * @returns {{id: string, role: 'Buyer'|'Seller'}|null}
 */
export function conversationPeer(chat, userId) {
  if (!userId || !chat?.buyer_id || !chat.seller_id || chat.buyer_id === chat.seller_id) return null;
  if (chat.buyer_id === userId) return { id: chat.seller_id, role: 'Seller' };
  if (chat.seller_id === userId) return { id: chat.buyer_id, role: 'Buyer' };
  return null;
}

/** @param {unknown} value */
export function publicPeerName(value) {
  if (typeof value !== 'string') return undefined;
  const name = value.trim();
  return name.length >= 2 && name.length <= 60 ? name : undefined;
}

/** Keep only the name from a previously authorized matching conversation.
 * Never retain stale rows, signed photos, preview text, or another peer's name.
 * @template {{id: string, peerId: string, peerRole: 'Buyer'|'Seller', peerName?: string}} T
 * @param {T[]} previous
 * @param {T[]} current
 * @returns {T[]}
 */
export function retainAuthorizedPeerNames(previous, current) {
  const old = new Map(previous.map(row => [row.id, row]));
  return current.map(row => {
    const prior = old.get(row.id);
    return prior && prior.peerId === row.peerId && prior.peerRole === row.peerRole
      ? { ...row, peerName: publicPeerName(prior.peerName) }
      : row;
  });
}
