import 'react-native-url-polyfill/auto';
import { processLock, createClient } from '@supabase/supabase-js';

import { sessionStorage } from './sessionStorage';

export const backendUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const url = backendUrl;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const backend = url && key ? createClient(url, key, {
  auth: { storage: sessionStorage, lock: processLock, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
}) : null;

/**
 * @typedef {object} Listing
 * @property {string} id
 * @property {string} title
 * @property {string|null} description
 * @property {number} price
 * @property {string} city
 * @property {string} category
 * @property {boolean} sold
 * @property {'approved' | 'pending' | 'rejected'} banana_review_state
 * @property {string|null} seller_id
 */
export const listingFields = 'id,title,description,price,city,category,sold,seller_id,banana_review_state';
export const cities = ['Bosaso', 'Mogadishu', 'Hargeisa', 'Kismayo', 'Baidoa', 'Garowe', 'Beledweyne', 'Galkayo'];
export const categories = [
  'Electronics', 'Furniture', 'Clothes', 'Vehicles', 'Home',
  'Food & Groceries', 'Fish & Seafood', 'Farming & Livestock',
  'Baby & Kids', 'Beauty & Personal Care', 'Sports & Fitness',
  'Tools & Equipment', 'Books & Education', 'Other',
];

/** @param {number} value */
export function priceLabel(value) {
  return '$' + Number(value).toLocaleString('en-US');
}
