/** A thumbnail is encoded by the app and independently bounded by the database. */
export const MAX_PROFILE_JPEG = 65536;
/** @param {unknown} value */
export function profilePictureUri(value) {
  return typeof value === 'string' && value.length >= 16 && value.length <= MAX_PROFILE_JPEG &&
    /^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value) ? 'data:image/jpeg;base64,' + value : undefined;
}
/** @param {import('@supabase/supabase-js').SupabaseClient} client @param {string[]} ids */
export async function profilePictures(client, ids) {
  const unique = [...new Set(ids.filter(Boolean))].slice(0,100);
  if (!unique.length) return new Map();
  const {data,error} = await client.rpc('banana_profile_pictures',{p_ids:unique});
  if (error || !Array.isArray(data)) return new Map();
  const result = new Map();
  for (const row of data) {
    const uri = profilePictureUri(row.jpeg);
    if (uri) result.set(row.user_id, {uri, approved: Boolean(row.approved)});
  }
  return result;
}
