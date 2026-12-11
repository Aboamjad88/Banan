import * as SecureStore from 'expo-secure-store';
import { randomUUID } from 'expo-crypto';

const settings = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** @typedef {{id: string, parts: number}} Manifest */
/** @param {string} key @param {Manifest} manifest */
async function clearParts(key, manifest) {
  for (let index = 0; index < manifest.parts; index++) {
    await SecureStore.deleteItemAsync(key + '.' + manifest.id + '.' + index, settings);
  }
}

/** @param {string} key @returns {Promise<Manifest|null>} */
async function readManifest(key) {
  const value = await SecureStore.getItemAsync(key, settings);
  if (value === null) return null;
  // A corrupt manifest must never trigger unbounded SecureStore reads or
  // construct arbitrary storage keys from attacker-controlled metadata.
  let manifest;
  try { manifest = JSON.parse(value); } catch { return null; }
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest) ||
      typeof manifest.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(manifest.id) ||
      !Number.isInteger(manifest.parts) || manifest.parts < 1 || manifest.parts > 256) {
    return null;
  }
  return manifest;
}

export const sessionStorage = {
  /** @param {string} key */
  async getItem(key) {
    const manifest = await readManifest(key);
    if (!manifest) return null;
    let result = '';
    for (let index = 0; index < manifest.parts; index++) {
      const part = await SecureStore.getItemAsync(key + '.' + manifest.id + '.' + index, settings);
      if (part === null) return null;
      result += part;
    }
    // Partial or corrupted chunks must not crash session restoration.
    try { return decodeURIComponent(result); } catch { return null; }
  },

  /** @param {string} key @param {string} value */
  async setItem(key, value) {
    const previous = await readManifest(key);
    const chunks = encodeURIComponent(value).match(/.{1,1500}/g) || [''];
    // readManifest intentionally caps chunk counts; never write an unreadable session.
    if (chunks.length > 256) throw new Error('Session exceeds secure storage limit');
    const manifest = { id: randomUUID(), parts: chunks.length };
    try {
      for (const [index, chunk] of chunks.entries()) {
        await SecureStore.setItemAsync(key + '.' + manifest.id + '.' + index, chunk, settings);
      }
      await SecureStore.setItemAsync(key, JSON.stringify(manifest), settings);
    } catch (error) {
      await clearParts(key, manifest).catch(() => {});
      throw error;
    }
    if (previous) await clearParts(key, previous).catch(() => {});
  },

  /** @param {string} key */
  async removeItem(key) {
    const previous = await readManifest(key);
    await SecureStore.deleteItemAsync(key, settings);
    if (previous) await clearParts(key, previous);
  },
};
