/**
 * Minimal shared state container and localStorage helpers.
 * Deliberately small: larger feature state will be added with its owning page.
 */

import { CONFIG } from './config.js';

const state = {
  tasks: [],
  filters: { search: '', status: 'all', priority: 'all' },
  ui: {}
};

const listeners = new Set();

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    // Storage can be unavailable (private mode, disabled cookies). Fail silently.
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Persistence is best-effort only.
  }
}

export function getState() {
  return state;
}

export function setState(patch) {
  Object.assign(state, patch);
  listeners.forEach((listener) => listener(state));
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function loadPreference(name, fallback) {
  const key = CONFIG.storageKeys[name] || name;
  return readStorage(key, fallback);
}

export function savePreference(name, value) {
  const key = CONFIG.storageKeys[name] || name;
  writeStorage(key, value);
}
