/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{ kind: 'report', messageId: string } | { kind: 'block', peerId: string }} ChatSafetyAction */

/** @param {unknown} value */
function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/**
 * Only a still-current confirmation may initiate a safety mutation.
 * The shared session is not authority: verify the exact token on the server,
 * reject switches/refreshes before dispatch and pin the verified token for
 * the actual request. RLS/RPC remain the authoritative permission checks.
 * @param {Client} client
 * @param {(token: string) => Client} createBoundClient
 * @param {string} confirmedUserId
 * @param {ChatSafetyAction} action
 * @param {() => boolean} isCurrent
 */
export async function submitConfirmedChatSafetyAction(client, createBoundClient, confirmedUserId, action, isCurrent) {
  if (!isUuid(confirmedUserId) || !action ||
      (action.kind === 'report' ? !isUuid(action.messageId) :
        action.kind === 'block' ? !isUuid(action.peerId) || action.peerId === confirmedUserId : true)) {
    throw new Error('Invalid chat safety action');
  }
  if (!isCurrent()) throw new Error('Chat safety confirmation expired');
  const { data, error } = await client.auth.getSession();
  const session = data?.session;
  const token = session?.access_token;
  if (error || session?.user.id !== confirmedUserId || typeof token !== 'string' || !token || !isCurrent()) {
    throw new Error('Chat safety session unavailable');
  }
  const verified = await client.auth.getUser(token);
  if (verified.error || verified.data?.user?.id !== confirmedUserId || !isCurrent()) {
    throw new Error('Chat safety account not verified');
  }
  const latest = await client.auth.getSession();
  if (latest.error || latest.data?.session?.user.id !== confirmedUserId ||
      latest.data.session.access_token !== token || !isCurrent()) {
    throw new Error('Chat safety confirmation expired');
  }
  const bound = createBoundClient(token);
  if (action.kind === 'report') {
    const { error: reportError } = await bound.rpc('banana_report_message', { p_message_id: action.messageId });
    if (reportError) throw reportError;
  } else {
    const { error: blockError } = await bound.from('banana_user_blocks').insert({
      blocker_id: confirmedUserId, blocked_id: action.peerId,
    });
    if (blockError && blockError.code !== '23505') throw blockError;
  }
}
