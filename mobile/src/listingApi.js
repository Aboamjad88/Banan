/** @typedef {import('@supabase/supabase-js').SupabaseClient} Client */
/** @typedef {{title: string, description: string, city: string, category: string, price: number}} ListingInput */

/** @param {Client} client @param {string[]} paths @param {string|undefined} projectUrl */
export async function signListingPhotos(client, paths, projectUrl) {
  // Reject malformed caller data before requesting signed access to storage.
  if (!Array.isArray(paths) || paths.some(path => typeof path !== 'string' || !path.trim())) {
    throw new Error('Invalid photo paths');
  }
  // Storage paths must be canonical object keys, not URLs or traversal paths.
  // Reject ambiguous separators before asking Storage to sign anything.
  if (paths.some(path => path.startsWith('/') || path !== path.trim() || path.includes('%') || path.includes('\\') ||
    path.includes('?') || path.includes('#') || /[\u0000-\u001f\u007f]/.test(path) ||
    path.split('/').some(segment => !segment || segment === '.' || segment === '..'))) {
    throw new Error('Invalid photo paths');
  }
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
    // Signed URLs contain bearer tokens. Only render the requested object
    // from the configured project, including when Storage returns a relative URL.
    let project, parsed;
    try {
      project = new URL(projectUrl || '');
      if (project.protocol !== 'https:' || project.username || project.password ||
          project.pathname !== '/' || project.search || project.hash) throw new Error();
      if (/[\u0000-\u0020\u007f\\#]/.test(signedUrl)) throw new Error();
      const absolute = signedUrl.startsWith('/object/sign/')
        ? project.origin + '/storage/v1' + signedUrl : signedUrl;
      parsed = new URL(absolute);
      if (parsed.origin !== project.origin || parsed.username || parsed.password ||
          parsed.pathname !== '/storage/v1/object/sign/photos/' + path ||
          !parsed.searchParams.get('token') || parsed.hash) throw new Error();
    } catch {
      throw new Error('Invalid signed photo URL');
    }
    urls.set(path, parsed.toString());
  }
  return urls;
}

export class ListingPublicationUnconfirmed extends Error {
  constructor() { super('Listing publication could not be confirmed'); }
}

/** @param {Client} client @param {string} userId @param {string} id */
export async function checkListingPublication(client, userId, id) {
  if (![userId, id].every(value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value))) {
    throw new Error('Invalid listing identity');
  }
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || auth?.user?.id !== userId) throw authError || new Error('Listing seller does not match authenticated user');
  const { data, error } = await client.from('listings').select('id,banana_published')
    .eq('id', id).eq('seller_id', userId).maybeSingle();
  if (error) throw error;
  if (data === null) return 'missing';
  if (data?.id !== id || typeof data.banana_published !== 'boolean') throw new Error('Invalid publication response');
  return data.banana_published ? 'published' : 'draft';
}

/** @param {Client} client @param {string} userId @param {string} id @param {ListingInput} input @param {ArrayBuffer[]} photos @param {(stage: 'upload' | 'publish', completed: number, total: number) => void} [onProgress] */
export async function postListing(client, userId, id, input, photos, onProgress) {
  // Listing IDs become Storage object-key segments. Reject separators, traversal,
  // encoding and control characters before creating a draft or uploading files.
  if (typeof id !== 'string' || id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('Invalid listing ID');
  }
  // Seller IDs are embedded in Storage object keys. Reject path separators and
  // encoded or control characters before authentication or any database writes.
  if (typeof userId !== 'string' || userId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(userId)) {
    throw new Error('Invalid listing seller ID');
  }
  // Reject invalid photo counts before creating a draft or uploading any files.
  // The marketplace supports at most four photos per listing.
  if (!Array.isArray(photos) || photos.length < 1 || photos.length > 4) {
    throw new Error('A listing must contain between one and four photos');
  }
  // Validate the actual file signature, not just the declared JPEG MIME type.
  // Reject before creating a draft or touching storage; JPEG files begin FF D8 FF
  // and end with the FF D9 end-of-image marker.
  if (photos.some(bytes => !(bytes instanceof ArrayBuffer) || bytes.byteLength === 0)) {
    throw new Error('Listing photos must be non-empty ArrayBuffers');
  }
  // Bound upload size before creating a draft or allocating an upload request.
  // Four photos of up to 20 MiB each are permitted; larger files must be resized.
  const maxPhotoBytes = 20 * 1024 * 1024;
  if (photos.some(bytes => bytes.byteLength > maxPhotoBytes)) {
    throw new Error('Listing photos must not exceed 20 MiB each');
  }
  if (photos.some(bytes => {
    const view = new Uint8Array(bytes);
    return view.length < 5 || view[0] !== 0xff || view[1] !== 0xd8 ||
      view[2] !== 0xff || view[view.length - 2] !== 0xff || view[view.length - 1] !== 0xd9;
  })) {
    throw new Error('Listing photos must contain valid JPEG signatures');
  }
  // Caller-provided listing fields are untrusted. Reject privileged columns before
  // the draft insert so a crafted client cannot set moderation or ownership state.
  const editableFields = new Set(['title', 'description', 'city', 'category', 'price']);
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
    !Object.keys(input).length || Object.keys(input).some(key => !editableFields.has(key))) {
    throw new Error('Invalid listing creation fields');
  }
  // Reject non-finite, negative, or non-numeric prices before any draft write.
  if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price < 0) {
    throw new Error('Invalid listing price');
  }
  // A caller-provided seller ID is not proof of identity. Authenticate before
  // creating drafts or uploading photos; RLS remains authoritative.
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData?.user?.id || authData.user.id !== userId) {
    throw new Error('Listing seller does not match authenticated user');
  }
  // Presentation callbacks must never interrupt or roll back a real listing.
  /** @param {'upload' | 'publish'} stage @param {number} completed */
  function report(stage, completed) {
    try { onProgress?.(stage, completed, photos.length); } catch { /* UI only */ }
  }
  try {
    const draft = await client.from('listings').insert({
      ...input, id, seller_id: userId, banana_published: false,
    });
    if (draft.error) throw draft.error;
    report('upload', 0);
    for (const [index, bytes] of photos.entries()) {
      const { error } = await client.storage.from('photos').upload(
        userId + '/' + id + '/' + index + '.jpg', bytes, { contentType: 'image/jpeg', upsert: false },
      );
      if (error) throw error;
      report('upload', index + 1);
    }
    report('publish', photos.length);
    const { data, error } = await client.rpc('banana_publish_native_listing', {
      p_id: id, p_photo_count: photos.length,
    });
    if (error || data !== id) throw error || new Error('Publication was not confirmed');
  } catch (error) {
    // A lost publish response can still represent a successful publication.
    // The SQL filter leaves it alone and returns the owner's visible status below.
    try {
      await client.from('listings').delete().eq('id', id).eq('seller_id', userId).eq('banana_published', false);
    } catch {
      // Draft expiry handles cleanup if the connection is still unavailable.
    }
    // Even if cleanup failed, separately check whether publication succeeded.
    let status;
    try { status = await checkListingPublication(client, userId, id); }
    catch { throw new ListingPublicationUnconfirmed(); }
    if (status === 'published') return id;
    if (status === 'draft') throw new ListingPublicationUnconfirmed();
    throw error;
  }
  return id;
}

/** @param {Client} client @param {string} id @param {string} userId @param {Partial<ListingInput> & {sold?: boolean}} values */
export async function updateOwnedListing(client, id, userId, values) {
  if (typeof id !== 'string' || id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('Invalid listing ID');
  }
  // Only seller-editable fields may leave the device. Never forward caller-supplied
  // ownership, moderation, publication, or photo metadata to the database.
  const allowed = new Set(['title', 'description', 'city', 'category', 'price', 'sold']);
  if (!values || typeof values !== 'object' || Array.isArray(values) ||
    !Object.keys(values).length || Object.keys(values).some(key => !allowed.has(key)) ||
    (Object.hasOwn(values, 'sold') && typeof values.sold !== 'boolean')) {
    throw new Error('Invalid listing update fields');
  }
  // Reject malformed prices before authentication or database updates.
  if (Object.hasOwn(values, 'price') &&
    (typeof values.price !== 'number' || !Number.isFinite(values.price) || values.price < 0)) {
    throw new Error('Invalid listing price');
  }
  // Reject malformed seller IDs before authentication or database writes.
  // Keep the same canonical ID contract used by listing creation.
  if (typeof userId !== 'string' || userId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(userId)) {
    throw new Error('Invalid listing seller ID');
  }
  // The caller's seller ID is not proof of ownership. Check the authenticated
  // account before issuing the write; database RLS is still authoritative.
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData?.user?.id || authData.user.id !== userId) {
    throw new Error('Listing seller does not match authenticated user');
  }
  const { data, error } = await client.from('listings').update(values)
    .eq('id', id).eq('seller_id', userId).select('id,sold').maybeSingle();
  if (error || data?.id !== id) throw error || new Error('Listing update was not confirmed');
  return data;
}

/** @param {Client} client @param {string} id @param {string} userId */
export async function deleteOwnedListing(client, id, userId) {
  if (typeof id !== 'string' || id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('Invalid listing ID');
  }
  // Reject malformed seller IDs before authentication or database writes.
  // Keep the same canonical ID contract used by listing creation.
  if (typeof userId !== 'string' || userId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(userId)) {
    throw new Error('Invalid listing seller ID');
  }
  // Never trust the caller-supplied seller ID for destructive operations.
  // RLS remains the final authority, but reject impersonation before any delete.
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData?.user?.id || authData.user.id !== userId) {
    throw new Error('Listing seller does not match authenticated user');
  }
  const { data, error } = await client.from('listings').delete()
    .eq('id', id).eq('seller_id', userId).select('id').maybeSingle();
  if (error || data?.id !== id) throw error || new Error('Listing deletion was not confirmed');
}
