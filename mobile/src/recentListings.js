import * as SecureStore from 'expo-secure-store';
import { readRecent, recentKey, rememberRecent } from './growthFeatures';
let writes = Promise.resolve();
/** @param {string|undefined} userId */
export async function getRecent(userId) {
  await writes.catch(() => {});
  return readRecent(await SecureStore.getItemAsync(recentKey(userId)).catch(() => null));
}
/** @param {string|undefined} userId @param {{id:string,price:number,hidden:boolean,banana_published:boolean,banana_review_state:string}} item */
export function recordRecent(userId, item) {
  const key = recentKey(userId);
  writes = writes.catch(() => {}).then(async () => {
    const previous = readRecent(await SecureStore.getItemAsync(key));
    const next = rememberRecent(previous, item);
    await SecureStore.setItemAsync(key, JSON.stringify(next));
  }).catch(() => {});
  return writes;
}
/** @param {string|undefined} userId */
export function clearRecent(userId) {
  const key = recentKey(userId);
  writes = writes.catch(() => {}).then(() => SecureStore.deleteItemAsync(key));
  return writes;
}
