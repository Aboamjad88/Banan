/** @param {import('@supabase/supabase-js').SupabaseClient} client */
export async function mayShowModeratorLink(client) {
  try {
    const { data, error } = await client.rpc('banana_admin_queue', {
      p_queue: 'listings', p_reviewed: false, p_after_at: null, p_after_id: null, p_limit: 1,
    }).select('cursor_id');
    return !error && Array.isArray(data) && data.length <= 1 &&
      data.every(row => row && typeof row.cursor_id === 'string' && row.cursor_id.length > 0);
  } catch {
    return false;
  }
}
