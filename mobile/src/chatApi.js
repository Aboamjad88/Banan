/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{id: string, chat_id: string, sender_id: string, body: string}} OutgoingMessage */

/** @param {Client} client @param {OutgoingMessage} message */
export async function sendChatMessage(client, message) {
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
