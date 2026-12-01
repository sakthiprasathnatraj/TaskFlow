/**
 * Shared task presentation helpers.
 *
 * Rendering is derived only from normalized tasks in the shared store. This
 * module reuses existing CSS classes so every page keeps the same visual style.
 */

import { icon } from './icons.js';
import { escapeHtml } from './ui.js';
import { hasActiveSearch } from './store.js';
import { taskRepository } from './taskRepository.js';
import { UI_PRIORITIES, UI_STATUSES } from './api.js';
import { getProductivitySeries, REFERENCE_DATE } from './mock/dashboard.js';

export const STATUS_LABELS = Object.freeze({
  todo: 'To Do',
  'in-progress': 'In Progress',
  completed: 'Completed'
});

export function isMock() {
  return taskRepository.isMock();
}

/** Fixed date in mock mode; current date in backend mode. */
export function referenceDate() {
  return isMock() ? REFERENCE_DATE : new Date().toISOString().slice(0, 10);
}

export function deriveStats(tasks, reference = referenceDate()) {
  const all = Array.isArray(tasks) ? tasks : [];
  const completed = all.filter((task) => task.status === 'completed').length;
  const pending = all.length - completed;
  const overdue = all.filter((task) => (
    task.status !== 'completed' && task.dueDate && task.dueDate < reference
  )).length;

  return { total: all.length, completed, pending, overdue };
}

/** Builds the seven-point "tasks touched" series from task updatedAt dates. */
export function deriveProductivity(tasks, reference = new Date()) {
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const counts = new Array(7).fill(0);
  const today = reference instanceof Date ? reference : new Date(reference);
  const all = Array.isArray(tasks) ? tasks : [];

  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - offset);
    const key = day.toISOString().slice(0, 10);
    const index = (day.getUTCDay() + 6) % 7;
    counts[index] = all.filter((task) => String(task.updatedAt || '').slice(0, 10) === key).length;
  }

  return labels.map((label, index) => ({ label, completed: counts[index] }));
}

export function getSeries(tasks) {
  // Keep the fixed preview series only while no global search is active.
  // Once the user searches, charts derive from the same filtered task list.
  return isMock() && !hasActiveSearch() ? getProductivitySeries() : deriveProductivity(tasks);
}

export function statusDetails(status) {
  if (status === 'completed') return { className: 'completed', iconName: 'circle-check' };
  if (status === 'in-progress') return { className: 'in-progress', iconName: 'clock-3' };
  return { className: 'todo', iconName: 'circle-dashed' };
}

export function priorityTone(priority) {
  if (priority === 'high') return 'danger';
  if (priority === 'medium') return 'warning';
  return 'info';
}

export function statusTone(status) {
  if (status === 'completed') return 'success';
  if (status === 'in-progress') return 'info';
  return 'warning';
}

/** Small text-only status note; reuses the existing demo-note component. */
export function renderSearchNotice({ term = '', visibleTasks = [] } = {}) {
  const query = String(term ?? '').trim();
  if (!query) return '';

  const count = Array.isArray(visibleTasks) ? visibleTasks.length : 0;
  const noun = count === 1 ? 'task' : 'tasks';
  const message = count === 0
    ? `No tasks match “${query}”.`
    : `${count} ${noun} match “${query}”.`;

  return `<div class="demo-note" data-search-notice>${icon('search')}<span>${escapeHtml(message)}</span></div>`;
}

/** Empty list message that keeps the current task-list styling. */
export function renderEmptyTasks(message) {
  return `<p class="empty-state">${escapeHtml(message)}</p>`;
}

export function formatDue(task, reference = referenceDate()) {
  if (!task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) return 'No due date';
  const date = new Date(`${task.dueDate}T00:00:00Z`);
  const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const isOverdue = task.status !== 'completed' && task.dueDate < reference;
  return `<span class="${isOverdue ? 'task-row__due--overdue' : ''}">${isOverdue ? 'Overdue · ' : ''}${escapeHtml(label)}</span>`;
}

export function isOverdue(task, reference = referenceDate()) {
  return Boolean(task.status !== 'completed' && task.dueDate && task.dueDate < reference);
}

export function renderStatCard({ label, value, hint, iconName, tone }) {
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

export function renderStats(tasks) {
  const stats = deriveStats(tasks);
  const preview = isMock();

  return `
    <section class="dashboard-stats" aria-label="Task statistics">
      ${renderStatCard({ label: 'Total tasks', value: stats.total, hint: preview ? 'In this preview workspace' : 'Across all tasks', iconName: 'list-todo', tone: 'accent' })}
      ${renderStatCard({ label: 'Completed', value: stats.completed, hint: 'Done and archived', iconName: 'circle-check', tone: 'success' })}
      ${renderStatCard({ label: 'Pending', value: stats.pending, hint: 'To do or in progress', iconName: 'circle-dashed', tone: 'warning' })}
      ${renderStatCard({ label: 'Overdue', value: stats.overdue, hint: preview ? 'Past the preview date' : 'Past the current date', iconName: 'triangle-alert', tone: 'danger' })}
    </section>`;
}

const CHART_DAY_LABELS = Object.freeze(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);

/** Normalizes any supplied series to exactly seven non-negative task counts. */
function normalizeChartSeries(series) {
  return CHART_DAY_LABELS.map((label, index) => {
    const point = Array.isArray(series) ? series[index] : null;
    const completed = Number(point?.completed);
    return {
      label,
      completed: Number.isFinite(completed) ? Math.max(0, completed) : 0
    };
  });
}

/** Builds a zero-based scale with integer ticks appropriate for task counts. */
function getChartScale(series) {
  const rawMax = series.reduce((max, point) => Math.max(max, point.completed), 0);
  const paddedMax = rawMax === 0 ? 1 : rawMax + Math.max(1, Math.ceil(rawMax * 0.1));

  // Small counts show every integer; larger ranges use a "nice" interval.
  let step = 1;
  if (paddedMax > 10) {
    const roughStep = paddedMax / 6;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const normalized = roughStep / magnitude;
    const niceStep = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    step = Math.max(1, Math.ceil(niceStep * magnitude));
  }

  const max = Math.ceil(paddedMax / step) * step;
  const ticks = [];
  for (let value = 0; value <= max; value += step) ticks.push(value);

  return { max, ticks };
}

export function renderChart(series) {
  const width = 640;
  const height = 210;
  const padX = 36;
  const padTop = 18;
  const padBottom = 34;
  const innerWidth = width - padX * 2;
  const innerHeight = height - padTop - padBottom;
  const baseline = padTop + innerHeight;
  const chartSeries = normalizeChartSeries(series);
  const scale = getChartScale(chartSeries);
  const step = innerWidth / (chartSeries.length - 1);

  const points = chartSeries.map((point, index) => ({
    ...point,
    x: padX + index * step,
    y: baseline - (point.completed / scale.max) * innerHeight
  }));

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseline.toFixed(1)} L ${points[0].x.toFixed(1)} ${baseline.toFixed(1)} Z`;

  const gridLines = scale.ticks.map((value) => {
    const y = baseline - (value / scale.max) * innerHeight;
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

  const caption = isMock() ? 'Mock preview series · last 7 days' : 'Derived from task activity · last 7 days';

  return `
    <figure class="chart" data-dashboard-chart>
      <svg class="chart__svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="productivity-chart-title productivity-chart-desc">
        <title id="productivity-chart-title">Productivity over the last seven days</title>
        <desc id="productivity-chart-desc">Tasks touched per day over the last seven days.</desc>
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
        <span>${escapeHtml(caption)}</span>
      </figcaption>
    </figure>`;
}

export function renderProgress(tasks) {
  const stats = deriveStats(tasks);
  const percent = stats.total === 0 ? 0 : Math.round((stats.completed / stats.total) * 100);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - percent / 100);
  const noun = isMock() ? 'preview tasks' : 'tasks';

  return `
    <div class="progress">
      <svg class="progress__ring" viewBox="0 0 140 140" role="img" aria-label="${percent}% of ${noun} completed">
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

/**
 * Single task row used by every task list. Extra actions stay in the badges
 * column. Search results opt into the detail fields through `showDetails`.
 */
export function renderTaskRow(task, {
  actionsHtml = '',
  draggable = false,
  showDetails = false,
  result = false
} = {}) {
  const status = statusDetails(task.status);
  const overdue = isOverdue(task);
  const meta = String(task.project ?? '').trim();
  const metaHtml = meta ? `<span class="task-row__meta">${escapeHtml(meta)}</span>` : '';
  const description = showDetails
    ? `<span class="task-row__description">${escapeHtml(task.description || 'No description provided')}</span>`
    : '';
  const statusBadge = showDetails
    ? `<span class="badge badge--${statusTone(task.status)}">${escapeHtml(STATUS_LABELS[task.status] || task.status || 'Unknown')}</span>`
    : '';
  const resultAttrs = result
    ? ` data-search-result="${escapeHtml(task.id)}" tabindex="0" role="button" aria-label="Edit ${escapeHtml(task.title)}"`
    : '';

  return `
    <li class="task-row${showDetails ? ' task-row--search-result' : ''}" data-task-id="${escapeHtml(task.id)}"${draggable ? ' draggable="true"' : ''}${resultAttrs}>
      <span class="task-row__status task-row__status--${status.className}">${icon(status.iconName)}</span>
      <span class="task-row__main">
        <span class="task-row__title">${escapeHtml(task.title)}</span>
        ${description}
        ${metaHtml}
      </span>
      <span class="task-row__badges">
        ${statusBadge}
        <span class="badge badge--${priorityTone(task.priority)}">${escapeHtml(task.priority)}</span>
        ${overdue ? '<span class="badge badge--danger">Overdue</span>' : ''}
        ${actionsHtml}
      </span>
      <span class="task-row__due">${formatDue(task)}</span>
      <span class="avatar avatar--sm" title="${escapeHtml(task.assignee.name)}" aria-label="${escapeHtml(task.assignee.name)}">${escapeHtml(task.assignee.initials)}</span>
    </li>`;
}

export function renderRecentTasks(tasks, emptyMessage = '') {
  const recent = [...tasks]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 5);

  if (recent.length === 0) {
    const message = emptyMessage || (isMock() ? 'No preview tasks yet.' : 'No tasks yet. Use Quick Create to add one.');
    return renderEmptyTasks(message);
  }

  return `<ul class="task-list">${recent.map((task) => renderTaskRow(task)).join('')}</ul>`;
}

export function pageHeader({ eyebrow, title, description, actionLabel, actionAttr }) {
  const action = actionLabel
    ? `<button class="btn btn--primary" type="button" ${actionAttr || ''}>${icon('plus')}${escapeHtml(actionLabel)}</button>`
    : '';

  return `
    <header class="page-header">
      <div>
        <p class="page-header__eyebrow">${escapeHtml(eyebrow)}</p>
        <h1 class="page-header__title" id="page-title">${escapeHtml(title)}</h1>
        <p class="page-header__description">${escapeHtml(description)}</p>
      </div>
      ${action}
    </header>`;
}

export function statusOptions(selected = 'todo') {
  return UI_STATUSES.map((status) => `<option value="${status}"${status === selected ? ' selected' : ''}>${STATUS_LABELS[status]}</option>`).join('');
}

export function priorityOptions(selected = 'medium') {
  return UI_PRIORITIES.map((priority) => `<option value="${priority}"${priority === selected ? ' selected' : ''}>${priority.charAt(0).toUpperCase()}${priority.slice(1)}</option>`).join('');
}

/** Create/edit form markup using the existing field and quick-create classes. */
export function taskFormHtml(task = null) {
  const source = task || {};
  const status = UI_STATUSES.includes(source.status) ? source.status : 'todo';
  const priority = UI_PRIORITIES.includes(source.priority) ? source.priority : 'medium';

  return `
    <form class="quick-create" data-task-form>
      <div class="field">
        <label class="field__label" for="task-form-title">Task title</label>
        <input class="field__input" id="task-form-title" name="title" type="text" maxlength="200" required autocomplete="off" placeholder="e.g. Review design feedback" value="${escapeHtml(source.title || '')}" />
      </div>
      <div class="field">
        <label class="field__label" for="task-form-description">Description</label>
        <input class="field__input" id="task-form-description" name="description" type="text" maxlength="2000" autocomplete="off" value="${escapeHtml(source.description || '')}" />
      </div>
      <div class="quick-create__row">
        <div class="field">
          <label class="field__label" for="task-form-status">Status</label>
          <select class="field__input" id="task-form-status" name="status">${statusOptions(status)}</select>
        </div>
        <div class="field">
          <label class="field__label" for="task-form-priority">Priority</label>
          <select class="field__input" id="task-form-priority" name="priority">${priorityOptions(priority)}</select>
        </div>
      </div>
      <div class="field">
        <label class="field__label" for="task-form-due">Due date</label>
        <input class="field__input" id="task-form-due" name="dueDate" type="date" value="${escapeHtml(source.dueDate || '')}" />
      </div>
      <div class="quick-create__actions">
        <button class="btn btn--primary btn--sm" type="submit">Save task</button>
        <button class="btn btn--ghost btn--sm" type="button" data-task-form-cancel>Cancel</button>
      </div>
    </form>`;
}

export function readTaskForm(form) {
  const data = new FormData(form);
  const dueDate = String(data.get('dueDate') || '');
  return {
    title: String(data.get('title') || '').trim(),
    description: String(data.get('description') || ''),
    status: UI_STATUSES.includes(data.get('status')) ? String(data.get('status')) : 'todo',
    priority: UI_PRIORITIES.includes(data.get('priority')) ? String(data.get('priority')) : 'medium',
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : ''
  };
}
