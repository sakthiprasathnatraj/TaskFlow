/**
 * Shared state container, task actions and localStorage helpers.
 * Tasks live here only: pages read from this store and never keep private copies.
 */

import { CONFIG } from './config.js';
import { taskRepository } from './taskRepository.js';

const state = {
  tasks: [],
  filters: { search: '', status: 'all', priority: 'all' },
  profile: { displayName: CONFIG.defaultDisplayName },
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

/* ---------- Display profile (local only, no authentication) ---------- */

function cleanDisplayName(value) {
  return String(value ?? '').trim();
}

export function getDisplayName() {
  return state.profile.displayName;
}

export function getInitials(name = getDisplayName()) {
  const parts = cleanDisplayName(name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('');
}

export function setDisplayName(value) {
  const name = cleanDisplayName(value);
  if (!name) throw new Error('Display name cannot be empty');

  const profile = { ...state.profile, displayName: name };
  savePreference('displayName', name);
  setState({ profile });
  return name;
}

state.profile.displayName = cleanDisplayName(
  loadPreference('displayName', CONFIG.defaultDisplayName)
) || CONFIG.defaultDisplayName;

/* ---------- Shared task state ---------- */

function sameId(left, right) {
  return left !== null && left !== undefined && right !== null && right !== undefined && String(left) === String(right);
}

function errorMessage(error) {
  return (error && error.message) || 'An unexpected error occurred';
}

export function getTasks() {
  return state.tasks;
}

export function getFilters() {
  return state.filters;
}

export function isTaskLoading() {
  return state.ui.taskLoading === true;
}

export function getTaskError() {
  return state.ui.taskError || null;
}

export function setFilters(patch) {
  setState({ filters: { ...state.filters, ...patch } });
}

export function getSearchTerm() {
  return String(state.filters.search ?? '').trim();
}

export function hasActiveSearch() {
  return getSearchTerm().length > 0;
}

export function hasActiveFilters() {
  const { status, priority } = state.filters;
  return (status && status !== 'all') || (priority && priority !== 'all');
}

/** Case-insensitive title/description match used by every page. */
export function matchesTaskSearch(task, term = getSearchTerm()) {
  const query = String(term ?? '').trim().toLowerCase();
  if (!query) return true;

  return [task?.title, task?.description]
    .some((value) => String(value ?? '').toLowerCase().includes(query));
}

/** Derived view of the shared tasks; no page keeps its own task collection. */
export function getVisibleTasks() {
  const term = getSearchTerm();
  return state.tasks.filter((task) => matchesTaskSearch(task, term));
}

/** Loads the shared task list through the repository. */
export async function loadTasks() {
  setState({ ui: { ...state.ui, taskLoading: true, taskError: null } });
  try {
    const tasks = await taskRepository.list();
    setState({ tasks, ui: { ...state.ui, taskLoading: false, taskError: null } });
    return tasks;
  } catch (error) {
    setState({ ui: { ...state.ui, taskLoading: false, taskError: errorMessage(error) } });
    throw error;
  }
}

function recordError(error) {
  setState({ ui: { ...state.ui, taskError: errorMessage(error) } });
  throw error;
}

export async function addTask(input) {
  let task;
  try {
    task = await taskRepository.create(input);
  } catch (error) {
    return recordError(error);
  }
  setState({
    tasks: [task, ...state.tasks],
    ui: { ...state.ui, taskError: null }
  });
  return task;
}

export async function updateTask(id, input) {
  let task;
  try {
    task = await taskRepository.update(id, input);
  } catch (error) {
    return recordError(error);
  }
  setState({
    tasks: state.tasks.map((item) => (sameId(item.id, id) ? task : item)),
    ui: { ...state.ui, taskError: null }
  });
  return task;
}

export async function removeTask(id) {
  try {
    await taskRepository.remove(id);
  } catch (error) {
    return recordError(error);
  }
  setState({
    tasks: state.tasks.filter((item) => !sameId(item.id, id)),
    ui: { ...state.ui, taskError: null }
  });
  return true;
}

/** Refreshes a single task from the repository (used by getTask consumers). */
export async function refreshTask(id) {
  let task;
  try {
    task = await taskRepository.get(id);
  } catch (error) {
    return recordError(error);
  }
  setState({
    tasks: state.tasks.map((item) => (sameId(item.id, id) ? task : item)),
    ui: { ...state.ui, taskError: null }
  });
  return task;
}
