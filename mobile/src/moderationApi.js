// The database checks moderator membership for every RPC. These checks also
// prevent accidental calls with malformed queue cursors or action arguments.
export const moderationQueues = ['listings', 'new', 'messages', 'accounts'];
export const moderationPageSize = 20;

/** @typedef {'listings'|'new'|'messages'|'accounts'} Queue */
/** @typedef {{at: string, id: string}} Cursor */
/** @typedef {{id?: string, user_id?: string, title?: string, listing_title?: string, reason?: string, details?: string, description?: string, city?: string, category?: string, price?: number, revision?: number, paths?: string[], body?: string, submitted_at?: string, requested_at?: string, review_decision?: string, moderation_flags?: unknown, photo_integrity_flags?: unknown, photo_ai_status?: unknown}} ModerationItem */

/** @type {Record<string, string>} */
const moderationReasons = Object.freeze({
  restricted_product_terms: 'Possible restricted item',
  investment_claim: 'Suspicious investment claim',
  credential_request: 'Possible password or code request',
  advance_payment_request: 'Possible advance payment request',
  external_link: 'External link',
  possible_duplicate: 'Possible duplicate listing',
  high_posting_frequency: 'High posting frequency',
  possible_harmful_language: 'Possible harmful language (review)'
});

/** Only trusted, known reason labels are displayed. Missing/malformed results are not a pass.
 * @param {unknown} value
 * @returns {string[]|null}
 */
export function moderationFlagLabels(value) {
  if (!Array.isArray(value) || value.length > Object.keys(moderationReasons).length ||
      value.some(code => typeof code !== 'string' || !Object.prototype.hasOwnProperty.call(moderationReasons, code))) return null;
  return [...new Set(value)].map(code => moderationReasons[code]);
}

/** @param {unknown} value */
export function moderationScreeningText(value) {
  const labels = moderationFlagLabels(value);
  const note = ' AI text screening is off for this listing. Manual review required.';
  if (labels === null) return 'Automated screening unavailable. Manual review required.' + note;
  if (labels.length === 0) return 'No automated text or spam flags. Review photos and details.' + note;
  return 'Review first: ' + labels.join(' · ') + '. These are possible risks, not confirmed violations.' + note;
}

/** Historical fictional test evidence, shown only for the exact staging backend.
 * @param {unknown} url
 * @returns {string|null}
 */
export function aiTestSummary(url) {
  if (url !== 'https://cfusfmmlvifkfjymhexo.supabase.co') return null;
  return 'Fictional AI connection test completed. AI screening of actual listings is off. Manual review required.';
}

/** @type {Record<string,string>} */
const photoReasons = Object.freeze({
  photo_count_needs_review: 'Photo count needs review',
  photo_unavailable: 'Photo file unavailable',
  photo_location_needs_review: 'Photo location needs review',
  photo_file_needs_review: 'Photo format or size needs review',
  possible_repeated_photo: 'Possible repeated photo'
});

/** @param {unknown} value @returns {string[]|null} */
export function photoFlagLabels(value) {
  if (!Array.isArray(value) || value.length > Object.keys(photoReasons).length ||
    value.some(code => typeof code !== 'string' || !Object.prototype.hasOwnProperty.call(photoReasons,code))) return null;
  return [...new Set(value)].map(code => photoReasons[code]);
}

/** @param {unknown} value */
export function photoScreeningText(value) {
  const labels=photoFlagLabels(value);
  const visual=' AI image-content screening is not enabled; review the actual photos.';
  if (labels === null) return 'Photo file checks unavailable.'+visual;
  if (!labels.length) return 'No photo file flags.'+visual;
  return 'Photo file review: '+labels.join(' · ')+'.'+visual;
}

/** @param {ModerationItem} item */
export function reviewPriority(item) {
  const text = moderationFlagLabels(item.moderation_flags);
  const photos = photoFlagLabels(item.photo_integrity_flags);
  const count = (text?.length ?? 0) + (photos?.length ?? 0);
  const incomplete = text === null || photos === null;
  const serious = text !== null && Array.isArray(item.moderation_flags) &&
    item.moderation_flags.some(code => ['possible_harmful_language','restricted_product_terms','credential_request'].includes(code));
  const rank = serious ? 3 : count ? 2 : incomplete ? 1 : 0;
  const label = rank === 3 ? 'Priority review — possible serious risk'
    : rank === 2 ? 'Review first — possible risk'
    : rank === 1 ? 'Screening incomplete — review carefully'
    : 'Manual review — no known rule flags';
  return { rank, count, label: label + (incomplete && rank >= 2 ? '. Some checks unavailable.' : '.') };
}

/** @param {ModerationItem} a @param {ModerationItem} b */
export function compareReviewPriority(a,b) {
  const left=reviewPriority(a),right=reviewPriority(b);
  return right.rank-left.rank || right.count-left.count;
}

/** @param {unknown} value */
function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 128 && /^[A-Za-z0-9_-]+$/.test(value);
}

/** @param {import('@supabase/supabase-js').SupabaseClient} client @param {Queue} queue @param {boolean} reviewed @param {Cursor|null} cursor */
export async function moderationPage(client, queue, reviewed = false, cursor = null) {
  if (!moderationQueues.includes(queue) || typeof reviewed !== 'boolean' || (reviewed && queue !== 'listings') ||
      (cursor && (!validId(cursor.id) || typeof cursor.at !== 'string' || !Number.isFinite(Date.parse(cursor.at))))) {
    throw new Error('Invalid moderation page');
  }
  const { data, error } = await client.rpc('banana_admin_queue', {
    p_queue: queue, p_reviewed: reviewed, p_after_at: cursor?.at ?? null,
    p_after_id: cursor?.id ?? null, p_limit: moderationPageSize,
  });
  if (error) throw error;
  if (!Array.isArray(data) || data.length > moderationPageSize ||
      data.some(row => !row || typeof row.item !== 'object' || row.item === null ||
        !validId(row.cursor_id) || typeof row.cursor_at !== 'string' || !Number.isFinite(Date.parse(row.cursor_at)) ||
        (queue === 'accounts' ? row.item.user_id : row.item.id) !== row.cursor_id ||
        (cursor && row.cursor_id === cursor.id)) ||
      new Set(data.map(row => row.cursor_id)).size !== data.length) {
    throw new Error('Invalid moderation response');
  }
  const last = data.at(-1);
  const items = /** @type {ModerationItem[]} */ (data.map(row => row.item));
  // Prioritize within the loaded page, never change the server pagination cursor.
  if (queue === 'new') items.sort(compareReviewPriority);
  return {
    items,
    cursor: data.length === moderationPageSize && last ? { at: last.cursor_at, id: last.cursor_id } : null,
  };
}

/** @param {import('@supabase/supabase-js').SupabaseClient} client @param {'resolve'|'dismiss'|'remove'|'approve'|'decline'|'close'|'complete'} action @param {ModerationItem} item */
export async function moderationAction(client, action, item) {
  if (!item || typeof item !== 'object') throw new Error('Invalid moderation action');
  let routine;
  let args;
  if ((action === 'resolve' || action === 'dismiss') && validId(item.id)) {
    routine = 'banana_review_report';
    args = { p_report_id: item.id, p_decision: action === 'resolve' ? 'resolved' : 'dismissed' };
  } else if (action === 'remove' && validId(item.id)) {
    routine = 'banana_remove_reported_listing';
    args = { p_report_id: item.id };
  } else if ((action === 'approve' || action === 'decline') && validId(item.id) &&
      Number.isInteger(item.revision) && Number(item.revision) >= 0) {
    routine = 'banana_review_listing';
    args = { p_id: item.id, p_revision: item.revision, p_approve: action === 'approve' };
  } else if (action === 'close' && typeof item.id === 'string' && /^\d{1,18}$/.test(item.id)) {
    routine = 'banana_close_message_report';
    args = { p_id: item.id };
  } else if (action === 'complete' && validId(item.user_id)) {
    routine = 'banana_complete_account_deletion';
    args = { p_user_id: item.user_id };
  } else {
    throw new Error('Invalid moderation action');
  }
  const { data, error } = await client.rpc(routine, args);
  if (error) throw error;
  return data;
}

/** @param {string} action @param {unknown} result */
export function moderationResult(action, result) {
  if (action === 'resolve' || action === 'dismiss') {
    const requested = action === 'resolve' ? 'resolved' : 'dismissed';
    return result === requested ? 'Report marked ' + requested + '.' : 'This report already has a different decision.';
  }
  if (action === 'remove') {
    if (result === 'removed') return 'Listing removed. Photo cleanup is queued.';
    return result === 'already_reviewed' ? 'This report was already reviewed.' : 'The listing was already unavailable.';
  }
  if (action === 'approve' || action === 'decline') {
    return result === true ? 'Listing ' + (action === 'approve' ? 'approved.' : 'declined.') : 'The listing changed or was already reviewed.';
  }
  if (action === 'close') return result === true ? 'Message report closed.' : 'This report was already closed or is unavailable.';
  if (action === 'complete') return result === true ? 'Deletion request marked complete.' : 'This request was already completed or is unavailable.';
  return 'Action completed.';
}


/** Merge a refreshed page without rendering the same moderation item twice.
 * @param {Queue} queue
 * @param {ModerationItem[]} previous
 * @param {ModerationItem[]} incoming
 */
export function mergeModerationItems(queue, previous, incoming) {
  const key = (/** @type {ModerationItem} */ item) => queue === 'accounts' ? item.user_id : item.id;
  const result = [...previous];
  const positions = new Map(result.map((item, index) => [key(item), index]));
  for (const item of incoming) {
    const id = key(item);
    if (!id) continue;
    const index = positions.get(id);
    if (index === undefined) {
      positions.set(id, result.length);
      result.push(item);
    } else if (item.revision === undefined || result[index].revision === undefined ||
      item.revision >= result[index].revision) {
      result[index] = item;
    }
  }
  return result;
}
