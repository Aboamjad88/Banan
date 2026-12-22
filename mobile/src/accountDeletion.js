/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */

/**
 * Submit only for the account that confirmed the dialog. The server verifies
 * the session token and receives a pinned token, even if the shared client
 * changes account before the RPC is transmitted.
 * @param {Client} client
 * @param {(token: string) => Client} createBoundClient
 * @param {string} confirmedUserId
 * @param {() => string|null} activeUserId
 * @returns {Promise<string>} confirmed server request timestamp, not completion
 */
export async function submitVerifiedDeletionRequest(client, createBoundClient, confirmedUserId, activeUserId) {
  if (!confirmedUserId || activeUserId() !== confirmedUserId) {
    throw new Error('Account changed before deletion request');
  }
  const { data, error } = await client.auth.getSession();
  const session = data?.session;
  const token = session?.access_token;
  if (error || session?.user.id !== confirmedUserId || typeof token !== 'string' || !token) {
    throw new Error('Deletion request session unavailable');
  }
  // Local session data is not authority. Verify this exact token on the server.
  const verified = await client.auth.getUser(token);
  if (verified.error || verified.data?.user?.id !== confirmedUserId || activeUserId() !== confirmedUserId) {
    throw new Error('Deletion request account not verified');
  }
  // Refuse a switched or refreshed session rather than silently rebind to it.
  const latest = await client.auth.getSession();
  if (latest.error || latest.data?.session?.user.id !== confirmedUserId ||
      latest.data.session.access_token !== token || activeUserId() !== confirmedUserId) {
    throw new Error('Account changed before deletion request');
  }
  const result = await createBoundClient(token).rpc('banana_request_account_deletion');
  const receipt = result.data;
  if (result.error || typeof receipt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(receipt) ||
      !Number.isFinite(Date.parse(receipt))) {
    throw new Error('Deletion request not confirmed');
  }
  return receipt;
}
