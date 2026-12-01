/**
 * Centralized Fetch API layer for TaskFlow.
 *
 * All backend enum mapping lives in this module. Pages only ever use the
 * frontend values (todo | in-progress | completed, low | medium | high).
 */

import { CONFIG } from './config.js';

export const UI_STATUSES = Object.freeze(['todo', 'in-progress', 'completed']);
export const UI_PRIORITIES = Object.freeze(['low', 'medium', 'high']);

const STATUS_TO_API = Object.freeze({
  todo: 'TODO',
  'in-progress': 'IN_PROGRESS',
  completed: 'COMPLETED'
});

const STATUS_TO_UI = Object.freeze({
  TODO: 'todo',
  IN_PROGRESS: 'in-progress',
  COMPLETED: 'completed'
});

const PRIORITY_TO_API = Object.freeze({
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH'
});

const PRIORITY_TO_UI = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high'
});

const GENERIC_ERROR = 'An unexpected error occurred';

/** Error thrown for API/network failures. Carries HTTP status when available. */
export class ApiError extends Error {
  constructor(message, status = 0, detail = null, title = null) {
    super(message || GENERIC_ERROR);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.title = title;
  }
}

export function normalizeStatus(value) {
  const key = String(value ?? '');
  if (STATUS_TO_UI[key]) return STATUS_TO_UI[key];
  if (UI_STATUSES.includes(key)) return key;
  return 'todo';
}

export function normalizePriority(value) {
  const key = String(value ?? '');
  if (PRIORITY_TO_UI[key]) return PRIORITY_TO_UI[key];
  if (UI_PRIORITIES.includes(key)) return key;
  return 'medium';
}

function isDateOnly(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Converts a backend task into the single normalized shape used by the UI. */
export function normalizeTask(raw) {
  const task = raw && typeof raw === 'object' ? raw : {};
  return {
    // IDs are opaque: the backend uses numbers, preview mode uses strings.
    id: task.id,
    title: typeof task.title === 'string' ? task.title : '',
    description: typeof task.description === 'string' ? task.description : '',
    priority: normalizePriority(task.priority),
    status: normalizeStatus(task.status),
    dueDate: isDateOnly(task.dueDate) ? task.dueDate : '',
    createdAt: typeof task.createdAt === 'string' ? task.createdAt : '',
    updatedAt: typeof task.updatedAt === 'string' ? task.updatedAt : '',
    // Neutral display defaults: the API has no project/assignee fields.
    project: typeof task.project === 'string' ? task.project : '',
    assignee: task.assignee && typeof task.assignee === 'object'
      ? {
          initials: String(task.assignee.initials ?? ''),
          name: String(task.assignee.name ?? '')
        }
      : { initials: '', name: '' }
  };
}

/** Builds the editable payload. id/timestamps are deliberately never included. */
export function toPayload(input = {}) {
  return {
    title: String(input.title ?? '').trim(),
    description: typeof input.description === 'string' ? input.description : '',
    priority: PRIORITY_TO_API[normalizePriority(input.priority)],
    status: STATUS_TO_API[normalizeStatus(input.status)],
    dueDate: isDateOnly(input.dueDate) ? input.dueDate : null
  };
}

function endpoint(path) {
  const base = String(CONFIG.apiBaseUrl || '/api').replace(/\/+$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

async function readPayload(response) {
  // DELETE returns 204 with no body; never attempt JSON parsing on it.
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
}

function problemMessage(payload) {
  const problem = payload && typeof payload === 'object' ? payload : {};
  const detail = typeof problem.detail === 'string' ? problem.detail.trim() : '';
  const title = typeof problem.title === 'string' ? problem.title.trim() : '';
  const message = detail || title || GENERIC_ERROR;
  return {
    message,
    detail: detail || null,
    title: title || null
  };
}

async function request(path, { method = 'GET', body } = {}) {
  let response;

  try {
    const init = {
      method,
      headers: { Accept: 'application/json' }
    };

    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    response = await fetch(endpoint(path), init);
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach the task API. Please try again.', 0);
  }

  const payload = await readPayload(response);

  if (!response.ok) {
    const problem = problemMessage(payload);
    throw new ApiError(problem.message, response.status, problem.detail, problem.title);
  }

  return payload;
}

export async function listTasks() {
  const payload = await request('/tasks');
  return Array.isArray(payload) ? payload.map(normalizeTask) : [];
}

export async function getTask(id) {
  const payload = await request(`/tasks/${encodeURIComponent(String(id))}`);
  return normalizeTask(payload);
}

export async function createTask(input) {
  const payload = await request('/tasks', { method: 'POST', body: toPayload(input) });
  return normalizeTask(payload);
}

export async function updateTask(id, input) {
  const payload = await request(`/tasks/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    body: toPayload(input)
  });
  return normalizeTask(payload);
}

export async function deleteTask(id) {
  await request(`/tasks/${encodeURIComponent(String(id))}`, { method: 'DELETE' });
  return true;
}

export const api = Object.freeze({
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask
});
