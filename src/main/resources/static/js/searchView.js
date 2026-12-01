/**
 * Dedicated global search results view.
 *
 * Results are derived from the shared store only. The route outlet swaps to
 * this view whenever a search term is active, on every functional page.
 */

import { icon } from './icons.js';
import { getSearchTerm, getTasks, getVisibleTasks } from './store.js';
import { escapeHtml } from './ui.js';
import { pageHeader, renderTaskRow } from './taskView.js';
import { openTaskModal } from './taskModal.js';

let eventsBound = false;

/** Builds the full main-content view for the current search term. */
export function renderSearchResultsPage(term = getSearchTerm()) {
  const query = String(term ?? '').trim();
  if (!query) return '';

  const tasks = getVisibleTasks();
  const header = pageHeader({
    eyebrow: 'Search',
    title: 'Search results',
    description: `Matching tasks for “${query}”`
  });

  if (tasks.length === 0) {
    return `
      <section class="page" aria-labelledby="page-title" data-search-results>
        ${header}
        <div class="card">
          <div class="card__header">
            <h2 class="card__title">No results</h2>
          </div>
          <div class="card__body">
            <p class="empty-state">No tasks found for ${escapeHtml(query)}</p>
          </div>
        </div>
      </section>`;
  }

  const noun = tasks.length === 1 ? 'task' : 'tasks';
  const rows = tasks.map((task) => renderTaskRow(task, { showDetails: true, result: true })).join('');

  return `
    <section class="page" aria-labelledby="page-title" data-search-results>
      ${header}
      <div class="demo-note" data-search-summary>
        ${icon('search')}
        <span>${tasks.length} ${noun} found for “${escapeHtml(query)}”. Select a result to edit it.</span>
      </div>
      <div class="card">
        <div class="card__header">
          <h2 class="card__title">Matching tasks</h2>
          <span class="badge badge--accent">${tasks.length} ${noun}</span>
        </div>
        <div class="card__body">
          <ul class="task-list search-results">${rows}</ul>
        </div>
      </div>
    </section>`;
}

/** Opens the shared editor when a result is clicked or activated by keyboard. */
function openResult(attributeValue) {
  const task = getTasks().find((item) => String(item.id) === String(attributeValue));
  if (task) openTaskModal(task);
}

export function bindSearchResultEvents() {
  if (eventsBound) return;
  eventsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const result = target.closest('[data-search-result]');
    if (!result) return;
    openResult(result.getAttribute('data-search-result'));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target;
    if (!target || typeof target.matches !== 'function' || !target.matches('[data-search-result]')) return;
    event.preventDefault();
    openResult(target.getAttribute('data-search-result'));
  });
}
