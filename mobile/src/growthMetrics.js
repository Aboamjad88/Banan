// Isolated rollout: only a deliberate Banana-Test build may call the candidate RPC.
import { validListingId } from './growthFeatures.js';
/** @param {string|undefined} url @param {string|undefined} flag */
export const growthMetricsEnabled = (url, flag) =>
  url === 'https://cfusfmmlvifkfjymhexo.supabase.co' && flag === 'true';
/** @param {string} action @param {string|null} [listing] @param {{stars?:number,price?:number}} [options] */
export function metricArgs(action, listing = null, options = {}) {
  if (!['stats','view','rate','watch','unwatch','alerts','watches','ack','withdraw_rating'].includes(action)) throw new Error('Invalid action');
  if (!['alerts','watches'].includes(action) && !validListingId(listing)) throw new Error('Invalid listing');
  if (action === 'rate' && (typeof options.stars!=='number' || !Number.isInteger(options.stars) || options.stars < 1 || options.stars > 5)) throw new Error('Invalid rating');
  if (action === 'ack' && (typeof options.price!=='number' || !Number.isFinite(options.price) || options.price < 0)) throw new Error('Invalid price');
  return {p_action:action,...(listing ? {p_listing:listing}:{}),...(action==='rate'?{p_stars:options.stars}:{}),...(action==='ack'?{p_price:options.price}:{})};
}
/** @typedef {{views:number,rating:number|null,buyers:number|null,minutes:number|null,canRate:boolean,watching:boolean,myRating:string|null}} GrowthMetrics */
/** @param {unknown} value @returns {GrowthMetrics|null} */
export function readMetrics(value) {
  if (!value || typeof value !== 'object') return null;
  const v = /** @type {Record<string,unknown>} */ (value);
  if (typeof v.views_30_days !== 'number' || !Number.isSafeInteger(v.views_30_days) || v.views_30_days < 0) return null;
  const rating = typeof v.rating_average==='number' && Number.isFinite(v.rating_average) && v.rating_average >=1 && v.rating_average<=5 ? v.rating_average:null;
  const buyers = typeof v.rating_buyers==='number' && Number.isSafeInteger(v.rating_buyers) && v.rating_buyers>=3 ? v.rating_buyers:null;
  return {views:v.views_30_days,rating:buyers!==null?rating:null,buyers:rating!==null?buyers:null,
    minutes:typeof v.response_minutes==='number'&&Number.isSafeInteger(v.response_minutes)&&v.response_minutes>=0?v.response_minutes:null,
    canRate:v.can_rate===true,watching:v.watching===true,
    myRating:typeof v.my_rating==='string'&&['pending','approved','rejected'].includes(v.my_rating)?v.my_rating:null};
}
/** @typedef {{listing_id:string,title:string,previous_price:number,current_price:number}} PriceAlert */
/** @typedef {{listing_id:string,title:string|null,available:boolean}} PriceWatch */
/** @param {unknown} value @returns {PriceAlert[]} */
export function readAlerts(value) {
  if(!Array.isArray(value)) return [];
  return value.filter(x=>x&&validListingId(x.listing_id)&&typeof x.title==='string'
    &&typeof x.previous_price==='number'&&Number.isFinite(x.previous_price)
    &&typeof x.current_price==='number'&&Number.isFinite(x.current_price)&&x.current_price>=0&&x.previous_price>x.current_price).slice(0,50);
}
/** @param {unknown} value @returns {PriceWatch[]} */
export function readWatches(value) {
  if(!Array.isArray(value)) return [];
  return value.filter(x=>x&&validListingId(x.listing_id)&&typeof x.available==='boolean'
    &&(x.available?typeof x.title==='string':x.title===null)).slice(0,50);
}
