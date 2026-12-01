/**
 * My Tasks page.
 *
 * Reads only from the shared store. Create, edit, complete and delete all go
 * through store actions, which delegate to the shared repository.
 */

import { icon, initIcons } from '../icons.js';
import { getActivePath, registerRoute } from '../router.js';
import { escapeHtml, showToast } from '../ui.js';
import { openTaskModal } from '../taskModal.js';
import {
  getFilters,
  getTasks,
  getTaskError,
  getVisibleTasks,
  hasActiveFilters,
  hasActiveSearch,
  removeTask,
  setFilters,
  subscribe,
  updateTask
} from '../store.js';
import { UI_PRIORITIES, UI_STATUSES } from '../api.js';
import { pageHeader, renderTaskRow, STATUS_LABELS } from '../taskView.js';

let eventsBound = false;
let subscriptionBound = false;

function filteredTasks() {
  const { status, priority } = getFilters();

  return getVisibleTasks().filter((task) => {
    if (status && status !== 'all' && task.status !== status) return false;
    if (priority && priority !== 'all' && task.priority !== priority) return false;
    return true;
  });
}

function taskInput(task) {
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate
  };
}

function renderFilters() {
  const filters = getFilters();
  const status = filters.status || 'all';
  const priority = filters.priority || 'all';

  return `
    <div class="quick-create__row">
      <div class="field">
        <label class="field__label" for="task-filter-status">Status</label>
        <select class="field__input" id="task-filter-status" data-task-filter="status">
          <option value="all"${status === 'all' ? ' selected' : ''}>All statuses</option>
          ${UI_STATUSES.map((value) => `<option value="${value}"${status === value ? ' selected' : ''}>${STATUS_LABELS[value]}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="task-filter-priority">Priority</label>
        <select class="field__input" id="task-filter-priority" data-task-filter="priority">
          <option value="all"${priority === 'all' ? ' selected' : ''}>All priorities</option>
          ${UI_PRIORITIES.map((value) => `<option value="${value}"${priority === value ? ' selected' : ''}>${value.charAt(0).toUpperCase()}${value.slice(1)}</option>`).join('')}
        </select>
      </div>
    </div>`;
}

function renderRows() {
  const tasks = filteredTasks();

  if (tasks.length === 0) {
    const message = getTasks().length === 0
      ? 'No tasks yet. Use New task to add one.'
      : hasActiveSearch()
        ? 'No tasks match your search.'
        : hasActiveFilters()
          ? 'No tasks match the current filters.'
          : 'No tasks match the current search or filters.';
    return `<p class="empty-state">${escapeHtml(message)}</p>`;
  }

  const rows = tasks.map((task) => {
    const id = escapeHtml(task.id);
    const actionsHtml = `
      <button class="icon-button icon-button--sm" type="button" data-task-toggle="${id}" title="Toggle completion" aria-label="Toggle completion for ${escapeHtml(task.title)}">${icon('circle-check')}</button>
      <button class="icon-button icon-button--sm" type="button" data-task-edit="${id}" title="Edit task" aria-label="Edit ${escapeHtml(task.title)}">${icon('sliders-horizontal')}</button>
      <button class="icon-button icon-button--sm" type="button" data-task-delete="${id}" title="Delete task" aria-label="Delete ${escapeHtml(task.title)}">${icon('x')}</button>`;
    return renderTaskRow(task, { actionsHtml });
  }).join('');

  return `<ul class="task-list">${rows}</ul>`;
}

function renderPage() {
  const error = getTaskError();

  return `
    <section class="page" aria-labelledby="page-title" data-page="tasks">
      ${pageHeader({
        eyebrow: 'Personal',
        title: 'My Tasks',
        description: 'Create, organize and track everything on your plate.',
        actionLabel: 'New task',
        actionAttr: 'data-task-create'
      })}
      ${error ? `<div class="demo-note">${icon('circle-alert')}<span>${escapeHtml(error)}</span></div>` : ''}
      <div class="card">
        <div class="card__header">
          <h2 class="card__title">All tasks</h2>
          <span class="badge">${filteredTasks().length} tasks</span>
        </div>
        <div class="card__body">${renderFilters()}</div>
        <div data-task-list>${renderRows()}</div>
      </div>
    </section>`;
}

function renderIfActive() {
  if (getActivePath() !== '/tasks') return;
  const container = document.querySelector('[data-route-outlet] .page-container');
  if (!container) return;
  container.innerHTML = renderPage();
  initIcons(container);

  const search = document.querySelector('[data-search-input]');
  const query = getFilters().search || '';
  if (search && search.value !== query) search.value = query;
}

function ensureSubscription() {
  if (subscriptionBound) return;
  subscriptionBound = true;
  subscribe(() => {
    if (hasActiveSearch()) return;
    renderIfActive();
  });
}

function findTask(id) {
  return getTasks().find((task) => String(task.id) === String(id)) || null;
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    if (target.closest('[data-task-create]')) {
      openTaskModal();
      return;
    }

    const edit = target.closest('[data-task-edit]');
    if (edit) {
      const task = findTask(edit.getAttribute('data-task-edit'));
      if (task) openTaskModal(task);
      return;
    }

    const toggle = target.closest('[data-task-toggle]');
    if (toggle) {
      const task = findTask(toggle.getAttribute('data-task-toggle'));
      if (!task) return;
      void updateTask(task.id, {
        ...taskInput(task),
        status: task.status === 'completed' ? 'todo' : 'completed'
      }).catch((error) => showToast(error.message || 'Unable to update task', 'error'));
      return;
    }

    const remove = target.closest('[data-task-delete]');
    if (remove) {
      const task = findTask(remove.getAttribute('data-task-delete'));
      if (!task) return;
      void removeTask(task.id)
        .then(() => showToast('Task deleted', 'success'))
        .catch((error) => showToast(error.message || 'Unable to delete task', 'error'));
    }
  });

  document.addEventListener('change', (event) => {
    const target = event.target;
    if (!target || typeof target.matches !== 'function') return;
    if (!target.matches('[data-task-filter]')) return;
    setFilters({ [target.getAttribute('data-task-filter')]: target.value });
  });
}

registerRoute('/tasks', () => {
  ensureSubscription();
  return renderPage();
});
bindEvents();
