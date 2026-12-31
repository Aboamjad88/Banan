// Isolated rollout: only a deliberate Banana-Test build may call the candidate RPC.
import { validListingId } from './growthFeatures.js';
export const growthMetricsEnabled = (url, flag) =>
  url === 'https://cfusfmmlvifkfjymhexo.supabase.co' && flag === 'true';
/** @param {string} action @param {string|null} [listing] @param {{stars?:number,price?:number}} [options] */
export function metricArgs(action, listing = null, options = {}) {
  if (!['stats','view','rate','watch','unwatch','alerts','watches','ack','withdraw_rating'].includes(action)) throw new Error('Invalid action');
  if (!['alerts','watches'].includes(action) && !validListingId(listing)) throw new Error('Invalid listing');
  if (action === 'rate' && (!Number.isInteger(options.stars) || options.stars < 1 || options.stars > 5)) throw new Error('Invalid rating');
  if (action === 'ack' && (!Number.isFinite(options.price) || options.price < 0)) throw new Error('Invalid price');
  return {p_action:action,...(listing ? {p_listing:listing}:{}),...(action==='rate'?{p_stars:options.stars}:{}),...(action==='ack'?{p_price:options.price}:{})};
}
export function readMetrics(value) {
  if (!value || typeof value !== 'object' || !Number.isSafeInteger(value.views_30_days) || value.views_30_days < 0) return null;
  const rating = Number.isFinite(value.rating_average) && value.rating_average >= 1 && value.rating_average <= 5 && Number.isSafeInteger(value.rating_buyers) && value.rating_buyers >=3;
  return {views:value.views_30_days,rating:rating?value.rating_average:null,buyers:rating?value.rating_buyers:null,
    minutes:Number.isSafeInteger(value.response_minutes)&&value.response_minutes>=0?value.response_minutes:null,
    canRate:value.can_rate===true,watching:value.watching===true,
    myRating:['pending','approved','rejected'].includes(value.my_rating)?value.my_rating:null};
}
