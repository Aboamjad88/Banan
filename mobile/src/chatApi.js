/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{id: string, chat_id: string, sender_id: string, body: string}} OutgoingMessage */

export const MAX_MESSAGE_LENGTH = 1000;

/** Shared composer/send validation. Preserve joiners inside visible text (including emoji).
 * @param {unknown} body
 */
export function isValidMessageBody(body) {
  return typeof body === 'string' && body.length <= MAX_MESSAGE_LENGTH &&
    Boolean(body.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim()) &&
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(body);
}

/** @param {Client} client @param {OutgoingMessage} message */
export async function sendChatMessage(client, message) {
  // Only the four message columns may be supplied by the mobile caller.
  // Reject malformed or privileged fields before any database request.
  const allowed = new Set(['id', 'chat_id', 'sender_id', 'body']);
  if (!message || typeof message !== 'object' || Array.isArray(message) ||
      Object.keys(message).length !== allowed.size ||
      Object.keys(message).some(key => !allowed.has(key)) ||
      typeof message.id !== 'string' || message.id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(message.id) ||
      typeof message.chat_id !== 'string' || message.chat_id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(message.chat_id) ||
      typeof message.sender_id !== 'string' || message.sender_id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(message.sender_id) ||
      !isValidMessageBody(message.body)) {
    throw new Error('Invalid chat message fields');
  }
  // The sender must be the authenticated account, not an arbitrary caller ID.
  // Database RLS remains the authoritative protection, including for stale sessions.
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData?.user?.id || authData.user.id !== message.sender_id) {
    throw new Error('Chat sender does not match authenticated user');
  }
  const messages = client.from('messages');
  const { error } = await messages.insert(message);
  if (!error) return;
  if (error.code === '23505') {
    const { data, error: lookupError } = await client.from('messages').select('id')
      .eq('id', message.id).eq('chat_id', message.chat_id).eq('sender_id', message.sender_id)
      .eq('body', message.body).maybeSingle();
    if (!lookupError && data?.id === message.id) return;
    if (lookupError) throw lookupError;
  }
  throw error;
}
