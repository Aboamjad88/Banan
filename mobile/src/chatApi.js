/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{id: string, chat_id: string, sender_id: string, body: string}} OutgoingMessage */

/** @param {Client} client @param {OutgoingMessage} message */
export async function sendChatMessage(client, message) {
  // Only the four message columns may be supplied by the mobile caller.
  // Reject malformed or privileged fields before any database request.
  const allowed = new Set(['id', 'chat_id', 'sender_id', 'body']);
  if (!message || typeof message !== 'object' || Array.isArray(message) ||
      Object.keys(message).length !== allowed.size ||
      Object.keys(message).some(key => !allowed.has(key)) ||
      typeof message.id !== 'string' || !message.id.trim() ||
      typeof message.chat_id !== 'string' || !message.chat_id.trim() ||
      typeof message.sender_id !== 'string' || !message.sender_id.trim() ||
      typeof message.body !== 'string' || !message.body.trim() || message.body.length > 1000) {
    throw new Error('Invalid chat message fields');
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
