/**
 * Phase 2 dashboard page.
 *
 * Registers itself with the existing hash router, so the shell, navigation and
 * theme system stay untouched. All displayed values are derived from the
 * isolated mock module; this file contains no demo statistics of its own.
 */

import { icon, initIcons } from '../icons.js';
import { registerRoute } from '../router.js';
import { escapeHtml, showToast } from '../ui.js';
import {
  createPreviewTask,
  getDashboardSnapshot,
  getProductivitySeries,
  isMockDataEnabled,
  MOCK_NOTICE,
  REFERENCE_DATE
} from '../mock/dashboard.js';

let previewTasks = [];
let dataLoaded = false;
let eventsBound = false;

function ensureData() {
  if (!dataLoaded) {
    previewTasks = getDashboardSnapshot();
    dataLoaded = true;
  }
}

/** Pure derivation: every statistic comes from the supplied task collection. */
export function deriveStats(tasks, referenceDate = REFERENCE_DATE) {
  const completed = tasks.filter((task) => task.status === 'completed').length;
  const pending = tasks.length - completed;
  const overdue = tasks.filter((task) => (
    task.status !== 'completed' && task.dueDate && task.dueDate < referenceDate
  )).length;

  return { total: tasks.length, completed, pending, overdue };
}

function renderPageHeader() {
  return `
    <header class="page-header">
      <div>
        <p class="page-header__eyebrow">Overview</p>
        <h1 class="page-header__title" id="page-title">Dashboard</h1>
        <p class="page-header__description">Your command center for tasks, progress and priorities.</p>
      </div>
      <button class="btn btn--primary" type="button" data-quick-create-focus>
        ${icon('plus')}New task
      </button>
    </header>`;
}

function renderStatCard({ label, value, hint, iconName, tone }) {
  return `
    <article class="card stat-card stat-card--${tone}">
      <div class="stat-card__top">
        <span class="stat-card__icon">${icon(iconName)}</span>
        <span class="stat-card__label">${escapeHtml(label)}</span>
      </div>
      <p class="stat-card__value">${value}</p>
      <p class="stat-card__hint">${escapeHtml(hint)}</p>
    </article>`;
}

function renderStats(tasks) {
  const stats = deriveStats(tasks);

  return `
    <section class="dashboard-stats" aria-label="Task statistics">
      ${renderStatCard({ label: 'Total tasks', value: stats.total, hint: 'In this preview workspace', iconName: 'list-todo', tone: 'accent' })}
      ${renderStatCard({ label: 'Completed', value: stats.completed, hint: 'Done and archived', iconName: 'circle-check', tone: 'success' })}
      ${renderStatCard({ label: 'Pending', value: stats.pending, hint: 'To do or in progress', iconName: 'circle-dashed', tone: 'warning' })}
      ${renderStatCard({ label: 'Overdue', value: stats.overdue, hint: 'Past the preview date', iconName: 'triangle-alert', tone: 'danger' })}
    </section>`;
}

function renderChart(series) {
  const width = 640;
  const height = 210;
  const padX = 36;
  const padTop = 18;
  const padBottom = 34;
  const innerWidth = width - padX * 2;
  const innerHeight = height - padTop - padBottom;
  const baseline = padTop + innerHeight;
  const max = Math.max(...series.map((point) => point.completed), 1);
  const step = series.length > 1 ? innerWidth / (series.length - 1) : 0;

  const points = series.map((point, index) => ({
    ...point,
    x: padX + index * step,
    y: padTop + innerHeight - (point.completed / max) * innerHeight
  }));

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseline.toFixed(1)} L ${points[0].x.toFixed(1)} ${baseline.toFixed(1)} Z`;

  const gridLines = [0, 1, 2, 3].map((index) => {
    const y = padTop + (innerHeight / 3) * index;
    const value = Math.round(max - (max / 3) * index);
    return `
      <line class="chart__grid-line" x1="${padX}" y1="${y.toFixed(1)}" x2="${width - padX}" y2="${y.toFixed(1)}" />
      <text class="chart__label" x="${padX - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end">${value}</text>`;
  }).join('');

  const dots = points.map((point) => `
    <circle class="chart__dot" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="4">
      <title>${escapeHtml(point.label)}: ${point.completed} tasks</title>
    </circle>`).join('');

  const labels = points.map((point) => `
    <text class="chart__label" x="${point.x.toFixed(1)}" y="${height - 10}" text-anchor="middle">${escapeHtml(point.label)}</text>`).join('');

  return `
    <figure class="chart">
      <svg class="chart__svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="productivity-chart-title productivity-chart-desc">
        <title id="productivity-chart-title">Productivity over the last seven days</title>
        <desc id="productivity-chart-desc">A mock preview series showing tasks touched per day. Monday 3, Tuesday 5, Wednesday 4, Thursday 6, Friday 5, Saturday 7, Sunday 4.</desc>
        <defs>
          <linearGradient id="dashboard-chart-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" class="chart__gradient-top" />
            <stop offset="100%" class="chart__gradient-bottom" />
          </linearGradient>
        </defs>
        ${gridLines}
        <path class="chart__area" d="${areaPath}" />
        <path class="chart__line" d="${linePath}" />
        ${dots}
        ${labels}
      </svg>
      <figcaption class="chart__caption">
        <span class="chart__legend"><span class="chart__legend-dot"></span>Tasks touched per day</span>
        <span>Mock preview series · last 7 days</span>
      </figcaption>
    </figure>`;
}

function priorityTone(priority) {
  if (priority === 'high') return 'danger';
  if (priority === 'medium') return 'warning';
  return 'info';
}

function statusDetails(status) {
  if (status === 'completed') return { className: 'completed', iconName: 'circle-check' };
  if (status === 'in-progress') return { className: 'in-progress', iconName: 'clock-3' };
  return { className: 'todo', iconName: 'circle-dashed' };
}

function formatDue(task) {
  if (!task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) return 'No due date';
  const date = new Date(`${task.dueDate}T00:00:00Z`);
  const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const isOverdue = task.status !== 'completed' && task.dueDate < REFERENCE_DATE;
  return `<span class="${isOverdue ? 'task-row__due--overdue' : ''}">${isOverdue ? 'Overdue · ' : ''}${escapeHtml(label)}</span>`;
}

function renderRecentTasks(tasks) {
  const recent = [...tasks]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 5);

  if (recent.length === 0) {
    return `<p class="empty-state">No preview tasks yet. Use Quick Create to add one.</p>`;
  }

  const rows = recent.map((task) => {
    const status = statusDetails(task.status);
    const isOverdue = task.status !== 'completed' && task.dueDate && task.dueDate < REFERENCE_DATE;

    return `
      <li class="task-row">
        <span class="task-row__status task-row__status--${status.className}">${icon(status.iconName)}</span>
        <span class="task-row__main">
          <span class="task-row__title">${escapeHtml(task.title)}</span>
          <span class="task-row__meta">${escapeHtml(task.project)} · ${escapeHtml(task.id)}</span>
        </span>
        <span class="task-row__badges">
          <span class="badge badge--${priorityTone(task.priority)}">${escapeHtml(task.priority)}</span>
          ${isOverdue ? '<span class="badge badge--danger">Overdue</span>' : ''}
        </span>
        <span class="task-row__due">${formatDue(task)}</span>
        <span class="avatar avatar--sm" title="${escapeHtml(task.assignee.name)}" aria-label="${escapeHtml(task.assignee.name)}">${escapeHtml(task.assignee.initials)}</span>
      </li>`;
  }).join('');

  return `<ul class="task-list">${rows}</ul>`;
}

function renderProgress(tasks) {
  const stats = deriveStats(tasks);
  const percent = stats.total === 0 ? 0 : Math.round((stats.completed / stats.total) * 100);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - percent / 100);

  return `
    <div class="progress">
      <svg class="progress__ring" viewBox="0 0 140 140" role="img" aria-label="${percent}% of preview tasks completed">
        <circle class="progress__track" cx="70" cy="70" r="54" transform="rotate(-90 70 70)" />
        <circle class="progress__value" cx="70" cy="70" r="54"
          transform="rotate(-90 70 70)"
          stroke-dasharray="${circumference.toFixed(2)}"
          stroke-dashoffset="${offset.toFixed(2)}" />
        <text class="progress__percent" x="70" y="70" text-anchor="middle" dominant-baseline="central">${percent}%</text>
      </svg>
      <ul class="progress__legend">
        <li><span class="progress__dot progress__dot--success"></span>Completed <strong>${stats.completed}</strong></li>
        <li><span class="progress__dot progress__dot--warning"></span>Pending <strong>${stats.pending}</strong></li>
        <li><span class="progress__dot progress__dot--danger"></span>Overdue <strong>${stats.overdue}</strong></li>
      </ul>
    </div>
    <div class="progress__bar" role="img" aria-label="Completed ${stats.completed}, pending ${stats.pending}, overdue ${stats.overdue}">
      <span class="is-completed" style="width: ${stats.total ? (stats.completed / stats.total) * 100 : 0}%"></span>
      <span class="is-pending" style="width: ${stats.total ? (stats.pending / stats.total) * 100 : 0}%"></span>
      <span class="is-overdue" style="width: ${stats.total ? (stats.overdue / stats.total) * 100 : 0}%"></span>
    </div>`;
}

function renderQuickCreate() {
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
      <p class="quick-create__note">${icon('info')}Preview only — tasks stay in memory and are never sent to a server.</p>
    </form>`;
}

function renderUnavailable() {
  return `
    <section class="page" aria-labelledby="page-title">
      ${renderPageHeader()}
      <div class="demo-note">
        ${icon('info')}
        <span>Preview data is disabled (CONFIG.useMockData = false). Connect the task API to load this dashboard.</span>
      </div>
    </section>`;
}

function renderDashboard() {
  ensureData();

  if (!isMockDataEnabled()) return renderUnavailable();

  return `
    <section class="page dashboard" aria-labelledby="page-title" data-dashboard>
      ${renderPageHeader()}
      <div class="demo-note dashboard__notice">
        ${icon('info')}
        <span><strong>Preview mode.</strong> ${escapeHtml(MOCK_NOTICE)}</span>
      </div>
      <p class="sr-only" data-dashboard-status aria-live="polite"></p>

      <div data-dashboard-stats>${renderStats(previewTasks)}</div>

      <div class="dashboard-grid">
        <div class="dashboard-grid__main">
          <section class="card dashboard-card" aria-labelledby="productivity-title">
            <div class="card__header">
              <h2 class="card__title" id="productivity-title">Productivity</h2>
              <span class="badge badge--accent">${icon('chart-line')}7 days</span>
            </div>
            ${renderChart(getProductivitySeries())}
          </section>

          <section class="card dashboard-card" aria-labelledby="recent-title">
            <div class="card__header">
              <h2 class="card__title" id="recent-title">Recent tasks</h2>
              <a class="card__link" href="#/tasks">View all ${icon('arrow-right')}</a>
            </div>
            <div data-dashboard-recent>${renderRecentTasks(previewTasks)}</div>
          </section>
        </div>

        <div class="dashboard-grid__side">
          <section class="card dashboard-card" aria-labelledby="progress-title">
            <div class="card__header">
              <h2 class="card__title" id="progress-title">Task completion</h2>
              <span class="badge">${icon('circle-check')}Preview</span>
            </div>
            <div data-dashboard-progress>${renderProgress(previewTasks)}</div>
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

/** Re-renders only the sections affected by a preview task creation. */
function refreshDashboardSections() {
  const statsHost = document.querySelector('[data-dashboard-stats]');
  if (statsHost) statsHost.innerHTML = renderStats(previewTasks);

  const recentHost = document.querySelector('[data-dashboard-recent]');
  if (recentHost) recentHost.innerHTML = renderRecentTasks(previewTasks);

  const progressHost = document.querySelector('[data-dashboard-progress]');
  if (progressHost) progressHost.innerHTML = renderProgress(previewTasks);

  const root = document.querySelector('[data-dashboard]');
  if (root) initIcons(root);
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

    const task = createPreviewTask({
      title,
      priority: data.get('priority'),
      dueDate: data.get('dueDate')
    });

    previewTasks = [task, ...previewTasks];
    refreshDashboardSections();
    form.reset();

    const input = form.querySelector('input[name="title"]');
    if (input) input.focus();

    showToast('Preview task added — mock data, not saved', 'success');

    const status = document.querySelector('[data-dashboard-status]');
    if (status) status.textContent = `Added preview task: ${title}. Dashboard statistics updated.`;
  });
}

registerRoute('/dashboard', renderDashboard);
bindEvents();
