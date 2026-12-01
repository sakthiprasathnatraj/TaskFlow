/**
 * Dashboard page.
 *
 * Every value is derived from the shared task store. The quick-create form
 * writes through the store/repository, so all other pages see the new task.
 * Markup and CSS classes are unchanged from the original dashboard.
 */

import { icon, initIcons } from '../icons.js';
import { registerRoute, getActivePath } from '../router.js';
import { escapeHtml, showToast } from '../ui.js';
import {
  addTask,
  getSearchTerm,
  getVisibleTasks,
  hasActiveSearch,
  subscribe,
  getTaskError
} from '../store.js';
import { taskRepository } from '../taskRepository.js';
import { MOCK_NOTICE } from '../mock/dashboard.js';
import {
  getSeries,
  isMock,
  renderChart,
  renderProgress,
  renderRecentTasks,
  renderSearchNotice,
  renderStats,
  pageHeader
} from '../taskView.js';

export { deriveStats } from '../taskView.js';

let subscriptionBound = false;
let eventsBound = false;

function dashboardIsActive() {
  return getActivePath() === '/dashboard' && Boolean(document.querySelector('[data-dashboard]'));
}

/** Re-renders only the sections backed by shared task data. */
function refreshDashboardSections() {
  const tasks = getVisibleTasks();

  const searchHost = document.querySelector('[data-dashboard-search]');
  if (searchHost) {
    searchHost.innerHTML = renderSearchNotice({ term: getSearchTerm(), visibleTasks: tasks });
  }

  const statsHost = document.querySelector('[data-dashboard-stats]');
  if (statsHost) statsHost.innerHTML = renderStats(tasks);

  const chartHost = document.querySelector('[data-dashboard-chart]');
  if (chartHost) chartHost.outerHTML = renderChart(getSeries(tasks));

  const recentHost = document.querySelector('[data-dashboard-recent]');
  if (recentHost) {
    recentHost.innerHTML = renderRecentTasks(
      tasks,
      hasActiveSearch() ? 'No tasks match your search.' : ''
    );
  }

  const progressHost = document.querySelector('[data-dashboard-progress]');
  if (progressHost) progressHost.innerHTML = renderProgress(tasks);

  const root = document.querySelector('[data-dashboard]');
  if (root) initIcons(root);
}

function ensureSubscription() {
  if (subscriptionBound) return;
  subscriptionBound = true;
  subscribe(() => {
    // The router owns the outlet while a global search is active.
    if (hasActiveSearch()) return;
    if (dashboardIsActive()) refreshDashboardSections();
  });
}

function renderPageHeader() {
  return pageHeader({
    eyebrow: 'Overview',
    title: 'Dashboard',
    description: 'Your command center for tasks, progress and priorities.',
    actionLabel: 'New task',
    actionAttr: 'data-quick-create-focus'
  });
}

function renderQuickCreate() {
  const note = isMock()
    ? 'Preview only — tasks stay in memory and are never sent to a server.'
    : 'Tasks are saved to the TaskFlow API.';

  return `
    <form class="quick-create" data-quick-create-form>
      <div class="field">
        <label class="field__label" for="quick-create-title">Task title</label>
        <input class="field__input" id="quick-create-title" name="title" type="text"
          maxlength="120" required autocomplete="off" placeholder="e.g. Review design feedback" />
      </div>
      <div class="quick-create__row">
        <div class="field">
          <label class="field__label" for="quick-create-priority">Priority</label>
          <select class="field__input" id="quick-create-priority" name="priority">
            <option value="low">Low</option>
            <option value="medium" selected>Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="quick-create-due">Due date</label>
          <input class="field__input" id="quick-create-due" name="dueDate" type="date" />
        </div>
      </div>
      <div class="quick-create__actions">
        <button class="btn btn--primary btn--sm" type="submit">${icon('plus')}Add task</button>
        <button class="btn btn--ghost btn--sm" type="reset">Clear</button>
      </div>
      <p class="quick-create__note">${icon('info')}${escapeHtml(note)}</p>
    </form>`;
}

function renderDashboard() {
  ensureSubscription();
  const tasks = getVisibleTasks();
  const preview = isMock();

  const notice = preview
    ? `<strong>Preview mode.</strong> ${escapeHtml(MOCK_NOTICE)}`
    : '<strong>Live data.</strong> Tasks are loaded from the TaskFlow API.';

  return `
    <section class="page dashboard" aria-labelledby="page-title" data-dashboard>
      ${renderPageHeader()}
      <div class="demo-note dashboard__notice">
        ${icon('info')}
        <span>${notice}</span>
      </div>
      ${getTaskError() ? `<div class="demo-note">${icon('circle-alert')}<span>${escapeHtml(getTaskError())}</span></div>` : ''}
      <div data-dashboard-search>${renderSearchNotice({ term: getSearchTerm(), visibleTasks: tasks })}</div>
      <p class="sr-only" data-dashboard-status aria-live="polite"></p>

      <div data-dashboard-stats>${renderStats(tasks)}</div>

      <div class="dashboard-grid">
        <div class="dashboard-grid__main">
          <section class="card dashboard-card" aria-labelledby="productivity-title">
            <div class="card__header">
              <h2 class="card__title" id="productivity-title">Productivity</h2>
              <span class="badge badge--accent">${icon('chart-line')}7 days</span>
            </div>
            ${renderChart(getSeries(tasks))}
          </section>

          <section class="card dashboard-card" aria-labelledby="recent-title">
            <div class="card__header">
              <h2 class="card__title" id="recent-title">Recent tasks</h2>
              <a class="card__link" href="#/tasks">View all ${icon('arrow-right')}</a>
            </div>
            <div data-dashboard-recent>${renderRecentTasks(
              tasks,
              hasActiveSearch() ? 'No tasks match your search.' : ''
            )}</div>
          </section>
        </div>

        <div class="dashboard-grid__side">
          <section class="card dashboard-card" aria-labelledby="progress-title">
            <div class="card__header">
              <h2 class="card__title" id="progress-title">Task completion</h2>
              <span class="badge">${icon('circle-check')}${preview ? 'Preview' : 'Live'}</span>
            </div>
            <div data-dashboard-progress>${renderProgress(tasks)}</div>
          </section>

          <section class="card dashboard-card" aria-labelledby="quick-create-title-heading">
            <div class="card__header">
              <h2 class="card__title" id="quick-create-title-heading">Quick create task</h2>
              <span class="badge badge--accent">${icon('sparkles')}Instant</span>
            </div>
            ${renderQuickCreate()}
          </section>
        </div>
      </div>
    </section>`;
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    if (target.closest('[data-quick-create-focus]')) {
      const input = document.querySelector('[data-quick-create-form] input[name="title"]');
      if (!input) return;
      if (typeof input.scrollIntoView === 'function') input.scrollIntoView({ block: 'center', behavior: 'smooth' });
      input.focus();
    }
  });

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form || typeof form.matches !== 'function' || !form.matches('[data-quick-create-form]')) return;

    event.preventDefault();
    if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;

    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) {
      const input = form.querySelector('input[name="title"]');
      if (input) input.focus();
      return;
    }

    void (async () => {
      try {
        const created = await addTask({
          title,
          priority: data.get('priority'),
          dueDate: data.get('dueDate'),
          status: 'todo'
        });
        refreshDashboardSections();
        form.reset();

        const input = form.querySelector('input[name="title"]');
        if (input) input.focus();

        showToast(isMock() ? 'Preview task added — mock data, not saved' : 'Task created', 'success');

        const status = document.querySelector('[data-dashboard-status]');
        if (status) status.textContent = `Added task: ${created.title}. Dashboard statistics updated.`;
      } catch (error) {
        showToast(error.message || 'Unable to create task', 'error');
      }
    })();
  });
}

registerRoute('/dashboard', renderDashboard);
bindEvents();
