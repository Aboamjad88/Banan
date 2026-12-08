/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{title: string, description: string, city: string, category: string, price: number}} ListingInput */

/** @param {Client} client @param {string[]} paths */
export async function signListingPhotos(client, paths) {
  if (!paths.length) return new Map();
  const { data, error } = await client.storage.from('photos').createSignedUrls([...new Set(paths)], 300);
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Invalid signed photo response');
  const requested = new Set(paths);
  const urls = new Map();
  const seen = new Set();
  for (const photo of data) {
    if (!photo || typeof photo !== 'object') throw new Error('Invalid signed photo entry');
    const { path, signedUrl, error: photoError } = photo;
    if (typeof path !== 'string' || !requested.has(path)) {
      throw new Error('Unexpected signed photo path');
    }
    if (seen.has(path)) throw new Error('Duplicate signed photo path');
    seen.add(path);
    if (photoError) continue;
    if (typeof signedUrl !== 'string' || !signedUrl) continue;
    urls.set(path, signedUrl);
  }
  return urls;
}

/** @param {Client} client @param {string} userId @param {string} id @param {ListingInput} input @param {ArrayBuffer[]} photos */
export async function postListing(client, userId, id, input, photos) {
  // Reject invalid photo counts before creating a draft or uploading any files.
  // The marketplace supports at most four photos per listing.
  if (!Array.isArray(photos) || photos.length < 1 || photos.length > 4) {
    throw new Error('A listing must contain between one and four photos');
  }
  // Reject malformed or empty JPEG payloads before any database/storage writes.
  if (photos.some(bytes => !(bytes instanceof ArrayBuffer) || bytes.byteLength === 0)) {
    throw new Error('Listing photos must be non-empty ArrayBuffers');
  }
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
