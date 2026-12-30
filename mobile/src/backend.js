import 'react-native-url-polyfill/auto';
import { processLock, createClient } from '@supabase/supabase-js';

import { sessionStorage } from './sessionStorage';

export const backendUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const url = backendUrl;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const backend = url && key ? createClient(url, key, {
  auth: { storage: sessionStorage, lock: processLock, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
}) : null;

// Verify Apple against an isolated in-memory auth client before admitting
// its confirmed session to the shared local account.
export function createAppleAuthClient() {
  if (!url || !key) throw new Error('Apple sign-in unavailable');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, lock: processLock },
  });
}

/** Create a short-lived client for a single confirmed deletion request.
 * Pin the verified user token rather than use the mutable shared auth session.
 * Never persist the token or use this client for unrelated operations.
 * @param {string} token
 */
export function createDeletionRequestClient(token) {
  if (!url || !key || !token) throw new Error('Deletion request session unavailable');
  return createClient(url, key, {
    accessToken: async () => token,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Single confirmed report/block action; use only the verified user's token.
 * @param {string} token
 */
export function createChatSafetyClient(token) {
  if (!url || !key || !token) throw new Error('Chat safety session unavailable');
  return createClient(url, key, {
    accessToken: async () => token,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Private rules status/read and explicit acceptance only, bound to the initiating account.
 * @param {string} token
 */
export function createRulesAcceptanceClient(token) {
  if (!url || !key || !token) throw new Error('Rules session unavailable');
  return createClient(url, key, {
    accessToken: async () => token,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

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

