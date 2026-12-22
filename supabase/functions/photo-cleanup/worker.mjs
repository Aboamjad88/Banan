const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const unsafePathCharacter = /[\\\u0000-\u001f\u007f]/u;

// Validate the whole claimed batch before any Storage removal. The database
// supplies the owner/listing prefix; this independent check rejects malformed
// claims rather than trusting an unexpectedly shaped service-role response.
function validateClaims(jobs) {
  if (!Array.isArray(jobs) || jobs.length > 5) throw new Error('Invalid photo cleanup claims');
  const listingIds = new Set();
  for (const job of jobs) {
    if (!job || typeof job.listing_id !== 'string' || !uuidPattern.test(job.listing_id)
        || listingIds.has(job.listing_id) || !Number.isSafeInteger(job.attempt) || job.attempt < 1
        || !Array.isArray(job.paths) || job.paths.length > 100) {
      throw new Error('Invalid photo cleanup claims');
    }
    listingIds.add(job.listing_id);
    const paths = new Set();
    let owner;
    for (const path of job.paths) {
      if (typeof path !== 'string' || unsafePathCharacter.test(path) || paths.has(path)) {
        throw new Error('Invalid photo cleanup paths');
      }
      const parts = path.split('/');
      if (parts.length < 3 || parts.some(part => !part || part === '.' || part === '..')
          || !uuidPattern.test(parts[0]) || parts[1] !== job.listing_id
          || (owner !== undefined && owner !== parts[0])) {
        throw new Error('Invalid photo cleanup paths');
      }
      owner = parts[0];
      paths.add(path);
    }
  }
}

export async function processPhotoCleanup(client) {
  let jobs;
  try {
    const claim = await client.rpc('banana_claim_photo_cleanup');
    if (claim.error) throw claim.error;
    jobs = claim.data;
  } catch {
    // Do not expose provider error messages, identifiers or object paths in logs.
    throw new Error('Could not claim photo cleanup jobs');
  }
  validateClaims(jobs);

  const outcomes = await Promise.allSettled(jobs.map(async (job) => {
    let retry = false;
    try {
      if (job.paths.length) {
        const { error: storageError } = await client.storage.from('photos').remove(job.paths);
        if (storageError) throw storageError;
      }
    } catch {
      retry = true;
      console.error('Photo cleanup storage removal failed');
    }

    const { error: finishError } = await client.rpc('banana_finish_photo_cleanup', {
      p_listing_id: job.listing_id,
      p_attempt: job.attempt,
      p_retry: retry,
    });
    if (finishError) throw finishError;
    return retry;
  }));

  const failed = outcomes.filter((outcome) => outcome.status === 'rejected');
  if (failed.length) {
    // Leases expire and are retried; do not attach raw provider errors.
    throw new Error('Could not record photo cleanup outcome');
  }
  return { claimed: jobs.length, retrying: outcomes.filter((outcome) => outcome.value).length };
}
