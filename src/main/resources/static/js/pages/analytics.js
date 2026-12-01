/**
 * Analytics page.
 *
 * All figures are derived from the shared task list. No separate analytics API
 * or invented metrics are used.
 */

import { icon, initIcons } from '../icons.js';
import { getActivePath, registerRoute } from '../router.js';
import { escapeHtml } from '../ui.js';
import {
  getSearchTerm,
  getTaskError,
  getTasks,
  getVisibleTasks,
  hasActiveSearch,
  subscribe
} from '../store.js';
import { UI_PRIORITIES, UI_STATUSES } from '../api.js';
import {
  getSeries,
  pageHeader,
  priorityTone,
  renderChart,
  renderProgress,
  renderSearchNotice,
  renderStatCard,
  renderStats,
  STATUS_LABELS,
  statusDetails
} from '../taskView.js';

let subscriptionBound = false;

function countBy(tasks, field) {
  return tasks.reduce((counts, task) => {
    const key = task[field];
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
}

function statusCards(tasks) {
  const counts = countBy(tasks, 'status');
  return UI_STATUSES.map((status) => {
    const details = statusDetails(status);
    const tone = status === 'completed' ? 'success' : status === 'in-progress' ? 'info' : 'warning';
    return renderStatCard({
      label: STATUS_LABELS[status],
      value: counts[status] || 0,
      hint: 'tasks',
      iconName: details.iconName,
      tone
    });
  }).join('');
}

function priorityCards(tasks) {
  const counts = countBy(tasks, 'priority');
  return UI_PRIORITIES.map((priority) => renderStatCard({
    label: `${priority.charAt(0).toUpperCase()}${priority.slice(1)} priority`,
    value: counts[priority] || 0,
    hint: 'tasks',
    iconName: priority === 'high' ? 'triangle-alert' : priority === 'medium' ? 'clock-3' : 'circle-dashed',
    tone: priorityTone(priority)
  })).join('');
}

function renderPage() {
  const tasks = getVisibleTasks();
  const allTasks = getTasks();
  const error = getTaskError();
  const noMatches = tasks.length === 0 && allTasks.length > 0 && Boolean(getSearchTerm());

  return `
    <section class="page" aria-labelledby="page-title" data-page="analytics">
      ${pageHeader({
        eyebrow: 'Insights',
        title: 'Analytics',
        description: 'Understand how work is moving across your workspace.'
      })}
      ${error ? `<div class="demo-note">${icon('circle-alert')}<span>${escapeHtml(error)}</span></div>` : ''}
      ${renderSearchNotice({ term: getSearchTerm(), visibleTasks: tasks })}
      ${noMatches ? '<p class="empty-state">No task data to chart for this search.</p>' : ''}
      ${renderStats(tasks)}

      <div class="dashboard-grid">
        <div class="dashboard-grid__main">
          <section class="card dashboard-card" aria-labelledby="analytics-productivity-title">
            <div class="card__header">
              <h2 class="card__title" id="analytics-productivity-title">Productivity</h2>
              <span class="badge badge--accent">${icon('chart-line')}7 days</span>
            </div>
            ${renderChart(getSeries(tasks))}
          </section>

          <section class="card dashboard-card" aria-labelledby="analytics-status-title">
            <div class="card__header">
              <h2 class="card__title" id="analytics-status-title">Status breakdown</h2>
              <span class="badge">${tasks.length} tasks</span>
            </div>
            <div class="card__body">
              <div class="preview-grid" data-analytics-status>${statusCards(tasks)}</div>
            </div>
          </section>
        </div>

        <div class="dashboard-grid__side">
          <section class="card dashboard-card" aria-labelledby="analytics-progress-title">
            <div class="card__header">
              <h2 class="card__title" id="analytics-progress-title">Task completion</h2>
              <span class="badge">${icon('circle-check')}Overall</span>
            </div>
            ${renderProgress(tasks)}
          </section>

          <section class="card dashboard-card" aria-labelledby="analytics-priority-title">
            <div class="card__header">
              <h2 class="card__title" id="analytics-priority-title">Priority breakdown</h2>
              <span class="badge">${icon('triangle-alert')}Mixed</span>
            </div>
            <div class="card__body">
              <div class="preview-grid" data-analytics-priority>${priorityCards(tasks)}</div>
            </div>
          </section>
        </div>
      </div>
    </section>`;
}

function renderIfActive() {
  if (getActivePath() !== '/analytics') return;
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

registerRoute('/analytics', () => {
  ensureSubscription();
  return renderPage();
});
