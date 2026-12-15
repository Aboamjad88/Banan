// Keyset pagination preserves timestamp precision and orders ties by UUID.
export const messagePageSize = 100;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

/** @typedef {{at: string, id: string}} MessageCursor */
/** @typedef {{id: string, sender_id: string|null, body: string, created_at: string}} MessageRow */

/** @param {import('@supabase/supabase-js').SupabaseClient} client
 * @param {string} chatId @param {MessageCursor|null} before
 */
export async function fetchMessagePage(client, chatId, before = null) {
  if (typeof chatId !== 'string' || !uuid.test(chatId) ||
      (before && (typeof before.id !== 'string' || !uuid.test(before.id) ||
        typeof before.at !== 'string' || !timestamp.test(before.at) || !Number.isFinite(Date.parse(before.at))))) {
    throw new Error('Invalid message cursor');
  }
  let query = client.from('messages').select('id,sender_id,body,created_at')
    .eq('chat_id', chatId).order('created_at', { ascending: false })
    .order('id', { ascending: false }).limit(messagePageSize + 1);
  if (before) {
    // The timestamp and UUID are strictly validated before entering filter syntax.
    query = query.or('created_at.lt."' + before.at + '",and(created_at.eq."' + before.at + '",id.lt.' + before.id + ')');
  }
  const { data, error } = await query;
  if (error) throw error;
  if (!Array.isArray(data) || data.length > messagePageSize + 1 ||
      data.some(row => !row || typeof row.id !== 'string' || !uuid.test(row.id) ||
        typeof row.created_at !== 'string' || !timestamp.test(row.created_at) || !Number.isFinite(Date.parse(row.created_at))) ||
      new Set(data.map(row => row.id)).size !== data.length) {
    throw new Error('Invalid message page');
  }
  const page = /** @type {MessageRow[]} */ (data.slice(0, messagePageSize));
  const last = page.at(-1);
  return {
    items: page.reverse(),
    next: data.length > messagePageSize && last ? { at: last.created_at, id: last.id } : null,
  };
}
