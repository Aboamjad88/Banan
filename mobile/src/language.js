import { useEffect, useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';
import { somali } from './translations';

const KEY = 'banana.interface.language';
/** @type {'en'|'so'} */
let language = 'en';
/** @type {Set<() => void>} */
const listeners = new Set();
let changed = false;
/** @type {Promise<void>|null} */
let hydration = null;
let writes = Promise.resolve();

function notify() {
  for (const listener of listeners) listener();
}

/** @param {() => void} listener */
function subscribe(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function snapshot() { return language; }

function hydrate() {
  if (!hydration) {
    hydration = SecureStore.getItemAsync(KEY).then(value => {
      if (!changed && (value === 'en' || value === 'so') && value !== language) {
        language = value;
        notify();
      }
    }).catch(() => {});
  }
  return hydration;
}

/** @param {'en'|'so'} value */
export function setLanguage(value) {
  if (value !== 'en' && value !== 'so') return;
  changed = true;
  if (language !== value) {
    language = value;
    notify();
  }
  writes = writes.then(() => SecureStore.setItemAsync(KEY, value)).catch(() => {});
}

/** @param {string} value */
export function t(value) {
  if (language !== 'so') return value;
  if (value.endsWith(' ✓')) return (somali[value.slice(0, -2)] ?? value.slice(0, -2)) + ' ✓';
  return Object.prototype.hasOwnProperty.call(somali, value) ? somali[value] : value;
}

export function useLanguage() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { void hydrate(); }, []);
  return current;
}
