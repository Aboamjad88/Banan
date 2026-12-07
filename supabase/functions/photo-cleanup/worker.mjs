export async function processPhotoCleanup(client) {
  const { data: jobs, error } = await client.rpc('banana_claim_photo_cleanup');
  if (error) throw error;
  const queue = jobs ?? [];
  if (!Array.isArray(queue)) throw new TypeError('Photo cleanup claim must return an array');

  const outcomes = await Promise.allSettled(queue.map(async (job) => {
    // Invalid claim metadata cannot be safely acknowledged: never send null or
    // malformed identifiers to the privileged completion RPC.
    if (!job || typeof job !== 'object' || Array.isArray(job) || typeof job.listing_id !== 'string' || !job.listing_id.trim() || !Number.isSafeInteger(job.attempt) || job.attempt < 1) {
      throw new TypeError('Photo cleanup job must have a listing ID and positive integer attempt');
    }
    let retry = false;
    try {
      if (!Array.isArray(job.paths) || !job.paths.every(path => typeof path === 'string' && path.trim().length > 0 && !/[\x00-\x1f\x7f]/.test(path) && !path.includes('\\') && path.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..'))) {
        throw new TypeError('Photo cleanup paths must be an array of non-empty strings');
      }
      if (job.paths.length) {
        const { error: storageError } = await client.storage.from('photos').remove(job.paths);
        if (storageError) throw storageError;
      }
    } catch (error) {
      retry = true;
      console.error('Photo cleanup failed', job.listing_id, error.message ?? String(error));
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
    throw new AggregateError(failed.map((outcome) => outcome.reason), 'Could not record photo cleanup outcome');
  }
  return { claimed: queue.length, retrying: outcomes.filter((outcome) => outcome.value).length };
}
