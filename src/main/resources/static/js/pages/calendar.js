/**
 * Calendar page.
 *
 * Tasks are grouped only by their real dueDate. Tasks without a due date are
 * never assigned an invented date; they are simply omitted from the month view.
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
import { pageHeader, renderSearchNotice, renderTaskRow } from '../taskView.js';

let eventsBound = false;
let subscriptionBound = false;
const today = new Date();
let viewMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));

function monthKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonth(date) {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function formatDay(dateOnly) {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day))
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function findTask(id) {
  return getTasks().find((task) => String(task.id) === String(id)) || null;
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

function tasksByDay() {
  const key = monthKey(viewMonth);
  const groups = new Map();
  let unscheduled = 0;

  getVisibleTasks().forEach((task) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate || '')) {
      unscheduled += 1;
      return;
    }
    if (!task.dueDate.startsWith(`${key}-`)) return;
    if (!groups.has(task.dueDate)) groups.set(task.dueDate, []);
    groups.get(task.dueDate).push(task);
  });

  return { groups, unscheduled };
}

function renderDays(groups) {
  const days = [...groups.keys()].sort();

  if (days.length === 0) {
    return `<p class="empty-state">${hasActiveSearch()
      ? 'No matching tasks are due in this month.'
      : 'No tasks are due in this month.'}</p>`;
  }

  return days.map((dateOnly) => {
    const tasks = groups.get(dateOnly);
    const rows = tasks.map((task) => {
      const id = escapeHtml(task.id);
      const actionsHtml = `
        <button class="icon-button icon-button--sm" type="button" data-calendar-toggle="${id}" title="Toggle completion" aria-label="Toggle completion for ${escapeHtml(task.title)}">${icon('circle-check')}</button>`;
      return renderTaskRow(task, { actionsHtml });
    }).join('');

    return `
      <section class="card">
        <div class="card__header">
          <h2 class="card__title">${escapeHtml(formatDay(dateOnly))}</h2>
          <span class="badge">${tasks.length} tasks</span>
        </div>
        <div data-calendar-day="${dateOnly}"><ul class="task-list">${rows}</ul></div>
      </section>`;
  }).join('');
}

function renderPage() {
  const { groups, unscheduled } = tasksByDay();
  const error = getTaskError();
  const visible = getVisibleTasks();

  return `
    <section class="page" aria-labelledby="page-title" data-page="calendar">
      ${pageHeader({
        eyebrow: 'Planning',
        title: 'Calendar',
        description: 'See deadlines and upcoming work in a monthly view.'
      })}
      ${error ? `<div class="demo-note">${icon('circle-alert')}<span>${escapeHtml(error)}</span></div>` : ''}
      ${renderSearchNotice({ term: getSearchTerm(), visibleTasks: visible })}
      <div class="quick-create__actions" data-calendar-controls>
        <button class="btn btn--secondary btn--sm" type="button" data-calendar-prev>${icon('chevron-left')}Previous</button>
        <span class="badge">${escapeHtml(formatMonth(viewMonth))}</span>
        <button class="btn btn--secondary btn--sm" type="button" data-calendar-next>Next${icon('chevron-right')}</button>
      </div>
      <div class="preview-grid">${renderDays(groups)}</div>
      ${unscheduled > 0 ? `<p class="empty-state">${unscheduled} task(s) have no due date and are not shown in the calendar.</p>` : ''}
    </section>`;
}

function renderIfActive() {
  if (getActivePath() !== '/calendar') return;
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

function shiftMonth(delta) {
  viewMonth = new Date(Date.UTC(viewMonth.getUTCFullYear(), viewMonth.getUTCMonth() + delta, 1));
  renderIfActive();
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    if (target.closest('[data-calendar-prev]')) {
      shiftMonth(-1);
      return;
    }
    if (target.closest('[data-calendar-next]')) {
      shiftMonth(1);
      return;
    }

    const toggle = target.closest('[data-calendar-toggle]');
    if (!toggle) return;
    const task = findTask(toggle.getAttribute('data-calendar-toggle'));
    if (!task) return;
    void updateTask(task.id, {
      ...taskInput(task),
      status: task.status === 'completed' ? 'todo' : 'completed'
    }).catch((error) => showToast(error.message || 'Unable to update task', 'error'));
  });
}

registerRoute('/calendar', () => {
  ensureSubscription();
  return renderPage();
});
bindEvents();
