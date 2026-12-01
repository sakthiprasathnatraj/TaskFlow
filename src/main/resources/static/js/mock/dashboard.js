/**
 * Shared mock task source for preview mode.
 *
 * IMPORTANT: Everything exported here is synthetic preview data. It is NOT a
 * database result, NOT a MySQL response and NOT connected to any backend API.
 * The task collection below is the single mock collection used by the shared
 * repository; it persists for the current application session only.
 */

import { CONFIG } from '../config.js';

/**
 * Fixed reference date keeps the "overdue" preview deterministic.
 * A live implementation would use the current date supplied by the API/server.
 */
export const REFERENCE_DATE = '2026-11-20';

export const MOCK_NOTICE =
  'Showing isolated preview data until the task API is available. Nothing on this page comes from a database.';

const ASSIGNEES = Object.freeze({
  AM: Object.freeze({ initials: 'AM', name: 'Alex Morgan' }),
  SJ: Object.freeze({ initials: 'SJ', name: 'Sam Jordan' }),
  RK: Object.freeze({ initials: 'RK', name: 'Riley Kim' }),
  DP: Object.freeze({ initials: 'DP', name: 'Dev Patel' })
});

/** Sample tasks used only for the preview. Status: completed | in-progress | todo. */
const TASKS = Object.freeze([
  Object.freeze({ id: 'TF-1048', title: 'Review onboarding feedback', status: 'in-progress', priority: 'high', project: 'Web App', dueDate: '2026-11-24', updatedAt: '2026-11-20T08:45:00Z', assignee: ASSIGNEES.AM }),
  Object.freeze({ id: 'TF-1047', title: 'Prepare sprint demo notes', status: 'todo', priority: 'medium', project: 'Web App', dueDate: '2026-11-21', updatedAt: '2026-11-20T07:30:00Z', assignee: ASSIGNEES.SJ }),
  Object.freeze({ id: 'TF-1046', title: 'Fix mobile navigation spacing', status: 'completed', priority: 'high', project: 'Web App', dueDate: '2026-11-19', updatedAt: '2026-11-19T16:10:00Z', assignee: ASSIGNEES.RK }),
  Object.freeze({ id: 'TF-1045', title: 'Update API error states', status: 'in-progress', priority: 'medium', project: 'Platform', dueDate: '2026-11-18', updatedAt: '2026-11-19T14:20:00Z', assignee: ASSIGNEES.DP }),
  Object.freeze({ id: 'TF-1044', title: 'Write release changelog', status: 'todo', priority: 'low', project: 'Docs', dueDate: '2026-11-17', updatedAt: '2026-11-19T11:05:00Z', assignee: ASSIGNEES.AM }),
  Object.freeze({ id: 'TF-1043', title: 'Polish dashboard empty states', status: 'completed', priority: 'medium', project: 'Web App', dueDate: '2026-11-22', updatedAt: '2026-11-18T15:40:00Z', assignee: ASSIGNEES.SJ }),
  Object.freeze({ id: 'TF-1042', title: 'Audit theme contrast tokens', status: 'completed', priority: 'high', project: 'Design System', dueDate: '2026-11-18', updatedAt: '2026-11-18T10:15:00Z', assignee: ASSIGNEES.RK }),
  Object.freeze({ id: 'TF-1041', title: 'Refactor notification service', status: 'todo', priority: 'high', project: 'Platform', dueDate: '2026-11-27', updatedAt: '2026-11-17T09:50:00Z', assignee: ASSIGNEES.DP }),
  Object.freeze({ id: 'TF-1040', title: 'Add keyboard shortcuts guide', status: 'completed', priority: 'low', project: 'Docs', dueDate: '2026-11-16', updatedAt: '2026-11-16T13:25:00Z', assignee: ASSIGNEES.AM }),
  Object.freeze({ id: 'TF-1039', title: 'Sync project milestones', status: 'completed', priority: 'medium', project: 'Planning', dueDate: '2026-11-15', updatedAt: '2026-11-15T12:00:00Z', assignee: ASSIGNEES.SJ }),
  Object.freeze({ id: 'TF-1038', title: 'Trim unused CSS utilities', status: 'completed', priority: 'low', project: 'Web App', dueDate: '2026-11-14', updatedAt: '2026-11-14T17:30:00Z', assignee: ASSIGNEES.RK }),
  Object.freeze({ id: 'TF-1037', title: 'Set up analytics events', status: 'completed', priority: 'medium', project: 'Platform', dueDate: '2026-11-13', updatedAt: '2026-11-13T08:40:00Z', assignee: ASSIGNEES.DP })
]);

/** Independent preview series for the productivity chart ("tasks touched"). */
const PRODUCTIVITY = Object.freeze([
  Object.freeze({ label: 'Mon', completed: 3 }),
  Object.freeze({ label: 'Tue', completed: 5 }),
  Object.freeze({ label: 'Wed', completed: 4 }),
  Object.freeze({ label: 'Thu', completed: 6 }),
  Object.freeze({ label: 'Fri', completed: 5 }),
  Object.freeze({ label: 'Sat', completed: 7 }),
  Object.freeze({ label: 'Sun', completed: 4 })
]);

let previewSequence = 1;

/** True while the frontend is explicitly configured to use preview data. */
export function isMockDataEnabled() {
  return CONFIG.useMockData !== false;
}

function copyTask(task) {
  return {
    ...task,
    assignee: { ...(task.assignee || {}) }
  };
}

/**
 * Normalizes a preview task to the same shape the API layer returns, so both
 * data sources are interchangeable for every page.
 */
function normalizeMockTask(task) {
  const source = task || {};
  return {
    id: source.id,
    title: String(source.title ?? ''),
    description: typeof source.description === 'string' ? source.description : '',
    priority: ['low', 'medium', 'high'].includes(source.priority) ? source.priority : 'medium',
    status: ['todo', 'in-progress', 'completed'].includes(source.status) ? source.status : 'todo',
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(source.dueDate ?? '')) ? source.dueDate : '',
    createdAt: String(source.createdAt ?? source.updatedAt ?? ''),
    updatedAt: String(source.updatedAt ?? ''),
    project: String(source.project ?? ''),
    assignee: {
      initials: String(source.assignee?.initials ?? ''),
      name: String(source.assignee?.name ?? '')
    }
  };
}

/** The single mutable mock collection for the current browser session. */
let mockTasks = TASKS.map(copyTask);

/** Returns copies so preview mutations never alter the source data. */
export function listMockTasks() {
  return mockTasks.map(copyTask).map(normalizeMockTask);
}

/** Backwards-compatible dashboard snapshot, now backed by the shared collection. */
export function getDashboardSnapshot() {
  return listMockTasks();
}

export function getMockTask(id) {
  const task = mockTasks.find((item) => String(item.id) === String(id));
  return task ? normalizeMockTask(copyTask(task)) : null;
}

export function createMockTask(input = {}) {
  const preview = createPreviewTask(input);
  const created = normalizeMockTask({
    ...preview,
    description: typeof input.description === 'string' ? input.description : '',
    status: ['todo', 'in-progress', 'completed'].includes(input.status) ? input.status : preview.status,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });
  mockTasks = [created, ...mockTasks];
  return normalizeMockTask(copyTask(created));
}

export function updateMockTask(id, input = {}) {
  const index = mockTasks.findIndex((item) => String(item.id) === String(id));
  if (index === -1) return null;

  const current = mockTasks[index];
  const updated = normalizeMockTask({
    ...current,
    title: String(input.title ?? current.title),
    description: typeof input.description === 'string' ? input.description : current.description,
    priority: ['low', 'medium', 'high'].includes(input.priority) ? input.priority : current.priority,
    status: ['todo', 'in-progress', 'completed'].includes(input.status) ? input.status : current.status,
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(input.dueDate ?? '')) ? input.dueDate : '',
    updatedAt: new Date().toISOString()
  });

  mockTasks[index] = updated;
  return normalizeMockTask(copyTask(updated));
}

export function removeMockTask(id) {
  const index = mockTasks.findIndex((item) => String(item.id) === String(id));
  if (index === -1) return false;
  mockTasks.splice(index, 1);
  return true;
}

export function getProductivitySeries() {
  return PRODUCTIVITY.map((point) => ({ ...point }));
}

/** Builds a preview-only task for the Quick Create form. */
export function createPreviewTask(input = {}) {
  const title = String(input.title || '').trim();
  const priority = ['low', 'medium', 'high'].includes(input.priority) ? input.priority : 'medium';
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(input.dueDate || '')) ? String(input.dueDate) : '';

  return {
    id: `TF-PREVIEW-${String(previewSequence++).padStart(3, '0')}`,
    title,
    status: 'todo',
    priority,
    project: 'Preview',
    dueDate,
    updatedAt: new Date().toISOString(),
    assignee: { ...ASSIGNEES.AM }
  };
}
