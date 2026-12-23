/** @typedef {{total: number, byChat: Record<string, number>}} UnreadCounts */
// Supabase reuses channels with the same topic. Each focused subscription
// needs its own topic while the previous channel is being removed.
let unreadChannelSequence = 0;
/** @param {string} screen @param {string} userId @param {number} refresh */
export function createUnreadChannelTopic(screen, userId, refresh) {
  return 'native-unread:' + screen + ':' + userId + ':' + refresh + ':' + (++unreadChannelSequence);
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const emptyUnread = () => /** @type {UnreadCounts} */ ({ total: 0, byChat: {} });

/** @param {unknown} data @returns {UnreadCounts} */
export function validateUnread(data) {
  const result = /** @type {UnreadCounts} */ (data);
  if (!result || !Number.isSafeInteger(result.total) || result.total < 0 ||
      !result.byChat || typeof result.byChat !== 'object' || Array.isArray(result.byChat)) throw new Error('Invalid unread count');
  let total = 0;
  for (const [id, count] of Object.entries(result.byChat)) {
    if (!uuid.test(id) || !Number.isSafeInteger(count) || count < 1) throw new Error('Invalid unread count');
    total += count;
  }
  if (total !== result.total) throw new Error('Inconsistent unread count');
  return result;
}

/** @param {number} count */
export const unreadBadge = count => count > 99 ? '99+' : String(count);
/** @param {number} count */
export const unreadLabel = count => count + (count === 1 ? ' unread message' : ' unread messages');

/** @param {import('@supabase/supabase-js').SupabaseClient} client @param {string} userId */
export async function fetchUnread(client, userId) {
  const { data, error } = await client.rpc('banana_unread_counts', { p_user_id: userId });
  if (error) throw error;
  return validateUnread(data);
}

/** Mark only incoming messages actually loaded for this account. Never infer a
 * read from inbox previews; the server independently validates visibility.
 * @param {import('@supabase/supabase-js').SupabaseClient} client
 * @param {string} userId
 * @param {import('./messagePages').MessageRow[]} rows
 * @param {() => boolean} isCurrent
 */
export async function markLoadedRead(client, userId, rows, isCurrent) {
  const ids = [...new Set(rows.filter(row => row.sender_id !== userId && uuid.test(row.id)).map(row => row.id))];
  for (let offset = 0; offset < ids.length; offset += 100) {
    if (!isCurrent()) return;
    const { error } = await client.rpc('banana_mark_messages_read', { p_user_id: userId, p_message_ids: ids.slice(offset, offset + 100) });
    if (error) throw error;
  }
}
