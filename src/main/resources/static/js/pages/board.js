/**
 * Kanban board page.
 *
 * Tasks are grouped by status from the shared store. Status changes are
 * persisted through store.updateTask and are visible on every other page.
 */

import { icon, initIcons } from '../icons.js';
import { getActivePath, registerRoute } from '../router.js';
import { escapeHtml, showToast } from '../ui.js';
import {
  getSearchTerm,
  getTaskError,
  getTasks,
  getVisibleTasks,
  hasActiveSearch,
  subscribe,
  updateTask
} from '../store.js';
import { UI_STATUSES } from '../api.js';
import { pageHeader, renderSearchNotice, renderTaskRow, STATUS_LABELS } from '../taskView.js';

let eventsBound = false;
let subscriptionBound = false;

function nextStatus(status) {
  if (status === 'todo') return 'in-progress';
  if (status === 'in-progress') return 'completed';
  return 'todo';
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

function findTask(id) {
  return getTasks().find((task) => String(task.id) === String(id)) || null;
}

function renderColumn(status) {
  const tasks = getVisibleTasks().filter((task) => task.status === status);

  const rows = tasks.map((task) => {
    const id = escapeHtml(task.id);
    const actionsHtml = `
      <button class="icon-button icon-button--sm" type="button" data-board-next="${id}" title="Move to ${STATUS_LABELS[nextStatus(task.status)]}" aria-label="Move ${escapeHtml(task.title)} to ${STATUS_LABELS[nextStatus(task.status)]}">${icon('chevron-right')}</button>`;
    return renderTaskRow(task, { actionsHtml, draggable: true });
  }).join('');

  const body = tasks.length === 0
    ? `<p class="empty-state">${hasActiveSearch() ? 'No matching tasks in this stage.' : 'No tasks in this stage.'}</p>`
    : `<ul class="task-list">${rows}</ul>`;

  return `
    <section class="card" data-board-column="${status}">
      <div class="card__header">
        <h2 class="card__title">${STATUS_LABELS[status]}</h2>
        <span class="badge">${tasks.length} tasks</span>
      </div>
      <div class="card__body" data-board-drop="${status}">${body}</div>
    </section>`;
}

function renderPage() {
  const error = getTaskError();
  const visible = getVisibleTasks();

  return `
    <section class="page" aria-labelledby="page-title" data-page="board">
      ${pageHeader({
        eyebrow: 'Workflow',
        title: 'Kanban Board',
        description: 'Move work from To Do to In Progress to Completed.'
      })}
      ${error ? `<div class="demo-note">${icon('circle-alert')}<span>${escapeHtml(error)}</span></div>` : ''}
      ${renderSearchNotice({ term: getSearchTerm(), visibleTasks: visible })}
      <div class="preview-grid">${UI_STATUSES.map(renderColumn).join('')}</div>
    </section>`;
}

function renderIfActive() {
  if (getActivePath() !== '/board') return;
  const container = document.querySelector('[data-route-outlet] .page-container');
  if (!container) return;
  container.innerHTML = renderPage();
  initIcons(container);
}

function ensureSubscription() {
  if (subscriptionBound) return;
  subscriptionBound = true;
  subscribe(() => {
    if (hasActiveSearch()) return;
    renderIfActive();
  });
}

function moveTask(id, status) {
  const task = findTask(id);
  if (!task || task.status === status) return;
  void updateTask(task.id, { ...taskInput(task), status })
    .catch((error) => showToast(error.message || 'Unable to update task', 'error'));
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const button = target.closest('[data-board-next]');
    if (!button) return;
    const task = findTask(button.getAttribute('data-board-next'));
    if (task) moveTask(task.id, nextStatus(task.status));
  });

  document.addEventListener('dragstart', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const row = target.closest('.task-row[data-task-id]');
    if (!row || !event.dataTransfer) return;
    event.dataTransfer.setData('text/plain', row.getAttribute('data-task-id'));
    event.dataTransfer.effectAllowed = 'move';
  });

  document.addEventListener('dragover', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (!target.closest('[data-board-drop]')) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  });

  document.addEventListener('drop', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const zone = target.closest('[data-board-drop]');
    if (!zone) return;
    event.preventDefault();
    const id = event.dataTransfer ? event.dataTransfer.getData('text/plain') : '';
    if (id) moveTask(id, zone.getAttribute('data-board-drop'));
  });
}

registerRoute('/board', () => {
  ensureSubscription();
  return renderPage();
});
bindEvents();
