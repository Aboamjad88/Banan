/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */

/** @param {Client} client @param {string} userId @param {() => boolean} isCurrent */
export async function listBlockedIds(client, userId, isCurrent) {
  const ids = new Set();
  const size = 100;
  for (let offset = 0; isCurrent(); offset += size) {
    const { data, error } = await client.from('banana_user_blocks').select('blocked_id')
      .eq('blocker_id', userId).order('blocked_id').range(offset, offset + size - 1);
    if (!isCurrent()) return [];
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Invalid blocked accounts response');
    for (const row of data) ids.add(row.blocked_id);
    if (data.length < size) break;
  }
  return [...ids];
}

/** @param {Client} client @param {string[]} ids @param {() => boolean} isCurrent */
export async function blockedNames(client, ids, isCurrent) {
  /** @type {Map<string, string>} */
  const names = new Map();
  for (let offset = 0; offset < ids.length && isCurrent(); offset += 75) {
    const batch = ids.slice(offset, offset + 75);
    try {
      const { data, error } = await client.from('profiles').select('id,name').in('id', batch);
      if (!isCurrent()) break;
      if (!error && Array.isArray(data)) {
        for (const profile of data) {
          if (batch.includes(profile.id) && typeof profile.name === 'string' && profile.name.trim()) {
            names.set(profile.id, profile.name);
          }
        }
      }
    } catch {
      // Names are optional; hidden or unavailable profiles must remain manageable.
    }
  }
  return names;
}

/** @param {Client} client @param {string} userId @param {string} id */
export async function unblockOwnedAccount(client, userId, id) {
  const auth = await client.auth.getUser();
  if (auth.error || auth.data?.user?.id !== userId || !id || id === userId) {
    throw new Error('Account could not be verified');
  }
  const { data, error } = await client.from('banana_user_blocks').delete()
    .eq('blocker_id', userId).eq('blocked_id', id).select('blocked_id').maybeSingle();
  if (error || data?.blocked_id !== id) throw error || new Error('Unblock was not confirmed');
}
