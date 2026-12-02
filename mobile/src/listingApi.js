/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{title: string, description: string, city: string, category: string, price: number}} ListingInput */

/** @param {Client} client @param {string[]} paths */
export async function signListingPhotos(client, paths) {
  if (!paths.length) return new Map();
  const { data, error } = await client.storage.from('photos').createSignedUrls([...new Set(paths)], 300);
  if (error) throw error;
  const urls = new Map();
  for (const { path, signedUrl, error: photoError } of data) {
    if (path && signedUrl && !photoError) urls.set(path, signedUrl);
  }
  return urls;
}

/** @param {Client} client @param {string} userId @param {string} id @param {ListingInput} input @param {ArrayBuffer[]} photos */
export async function postListing(client, userId, id, input, photos) {
  try {
    const draft = await client.from('listings').insert({
      ...input, id, seller_id: userId, banana_published: false,
    });
    if (draft.error) throw draft.error;
    for (const [index, bytes] of photos.entries()) {
      const { error } = await client.storage.from('photos').upload(
        userId + '/' + id + '/' + index + '.jpg', bytes, { contentType: 'image/jpeg', upsert: false },
      );
      if (error) throw error;
    }
    const { data, error } = await client.rpc('banana_publish_native_listing', {
      p_id: id, p_photo_count: photos.length,
    });
    if (error || data !== id) throw error || new Error('Publication was not confirmed');
  } catch (error) {
    // A lost publish response can still represent a successful publication.
    // The SQL filter leaves it alone and returns the owner's visible status below.
    try {
      await client.from('listings').delete().eq('id', id).eq('seller_id', userId).eq('banana_published', false);
      const status = await client.from('listings').select('id').eq('id', id)
        .eq('seller_id', userId).eq('banana_published', true).maybeSingle();
      if (!status.error && status.data?.id === id) return id;
    } catch {
      // Draft expiry handles cleanup if the connection is still unavailable.
    }
    throw error;
  }
  return id;
}

/** @param {Client} client @param {string} id @param {string} userId @param {Partial<ListingInput> & {sold?: boolean}} values */
export async function updateOwnedListing(client, id, userId, values) {
  const { data, error } = await client.from('listings').update(values)
    .eq('id', id).eq('seller_id', userId).select('id,sold').maybeSingle();
  if (error || data?.id !== id) throw error || new Error('Listing update was not confirmed');
  return data;
}

/** @param {Client} client @param {string} id @param {string} userId */
export async function deleteOwnedListing(client, id, userId) {
  const { data, error } = await client.from('listings').delete()
    .eq('id', id).eq('seller_id', userId).select('id').maybeSingle();
  if (error || data?.id !== id) throw error || new Error('Listing deletion was not confirmed');
}
