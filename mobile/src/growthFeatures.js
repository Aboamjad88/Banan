// Guest-first features; no new backend privileges or third-party SDKs.
export const RULES_VERSION = '2026-12';
export const MAX_RECENT = 20;
// Match only the project identity. Never embed or construct a routable
// Supabase host in the production bundle; network requests use supplied config.
const TEST_PROJECT_REF = 'cfusfmmlvifkfjymhexo';
/** @param {string|undefined} url */
export function isGrowthTestProject(url) {
  if (typeof url !== 'string') return false;
  const match = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(url);
  return Boolean(match && match[0] === url && match[1] === TEST_PROJECT_REF);
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** @param {unknown} value */
export const validListingId = value => typeof value === 'string' && UUID.test(value);
/** @param {string} path @param {boolean} accepted */
export const needsRulesScreen = (path, accepted) => accepted !== true &&
  !['/rules', '/terms', '/privacy', '/support', '/licenses', '/account'].includes(path);
/** @param {string|undefined} userId */
export const recentKey = userId => 'banana.recent.v1.' + (validListingId(userId) ? userId : 'guest');
/** @param {string|null} value @returns {{id:string,price:number}[]} */
export function readRecent(value) {
  try {
    const rows = JSON.parse(value || '[]');
    if (!Array.isArray(rows)) return [];
    return rows.filter(row => row && validListingId(row.id) && typeof row.price === 'number' && Number.isFinite(row.price) && row.price >= 0)
      .slice(0, MAX_RECENT);
  } catch { return []; }
}
/** @param {{id:string,price:number}[]} rows @param {{id:string,price:number,hidden:boolean,banana_published:boolean,banana_review_state:string}} listing */
export function rememberRecent(rows, listing) {
  if (!listing || !validListingId(listing.id) || !Number.isFinite(Number(listing.price)) || Number(listing.price) < 0 ||
      listing.hidden !== false || listing.banana_published !== true || listing.banana_review_state !== 'approved') return rows;
  return [{ id: listing.id, price: Number(listing.price) }, ...rows.filter(row => row.id !== listing.id)].slice(0, MAX_RECENT);
}
/** @param {{id:string,price:number}[]} rows @param {{id:string,price:number}} item */
export function previousHigherPrice(rows, item) {
  const previous = rows.find(row => row.id === item.id);
  return previous && previous.price > Number(item.price) ? previous.price : null;
}
/** @param {unknown} value */
export function offerDraft(value) {
  if (typeof value !== 'string' || !/^(?:[1-9][0-9]{0,6}|0)(?:\.[0-9]{1,2})?$/.test(value.trim())) return '';
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999) return '';
  return 'My offer is $' + amount.toFixed(2) + '.';
}
/** @param {{id:string,title:string,price:number,hidden:boolean,banana_published:boolean,banana_review_state:string}} listing @param {string|undefined} backendUrl */
export function testListingShare(listing, backendUrl) {
  if (!isGrowthTestProject(backendUrl) || !listing || !validListingId(listing.id) ||
      listing.hidden !== false || listing.banana_published !== true || listing.banana_review_state !== 'approved') return null;
  return {
    message: 'Banana Test — test listing, not the live marketplace\n' + String(listing.title).slice(0, 120) +
      ' · $' + Number(listing.price).toLocaleString('en-US') + '\nhttps://aboamjad88.github.io/Banan/#listing=' + listing.id,
  };
}
