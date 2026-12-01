/**
 * Hash-based client router.
 *
 * Hash routes keep every deep link on the Spring Boot static welcome page, so no
 * backend route configuration is required. Phase 2+ swaps the preview renderers
 * for real page modules via registerRoute().
 */

import { icon, initIcons } from './icons.js';
import { getSearchTerm, hasActiveSearch, subscribe } from './store.js';
import { bindSearchResultEvents, renderSearchResultsPage } from './searchView.js';

const DEFAULT_PATH = '/dashboard';

const ROUTES = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    icon: 'layout-dashboard',
    eyebrow: 'Overview',
    title: 'Dashboard',
    description: 'Your command center for tasks, progress and priorities.',
    preview: [
      { icon: 'circle-check', title: 'Task summary', text: 'Total, completed, pending and overdue counts will appear here.' },
      { icon: 'list-todo', title: 'Recent tasks', text: 'A live view of the work you touched most recently.' },
      { icon: 'chart-line', title: 'Productivity overview', text: 'Trends and momentum across your workspace.' }
    ]
  },
  {
    path: '/tasks',
    label: 'My Tasks',
    icon: 'list-todo',
    eyebrow: 'Personal',
    title: 'My Tasks',
    description: 'Create, organize and track everything on your plate.',
    action: { label: 'New task', icon: 'plus', title: 'Task creation is enabled with task management' },
    preview: [
      { icon: 'inbox', title: 'Task listing', text: 'A focused list with status and priority at a glance.' },
      { icon: 'sliders-horizontal', title: 'Search and filters', text: 'Find the right task by text, status or priority.' },
      { icon: 'plus', title: 'Create and edit', text: 'Lightweight dialogs for adding and updating tasks.' }
    ]
  },
  {
    path: '/board',
    label: 'Kanban Board',
    icon: 'kanban',
    eyebrow: 'Workflow',
    title: 'Kanban Board',
    description: 'Move work from To Do to In Progress to Completed.',
    preview: [
      { icon: 'columns-3', title: 'Three columns', text: 'To Do, In Progress and Completed, side by side.' },
      { icon: 'sparkles', title: 'Drag and drop', text: 'Cards move between columns with a native interaction.' },
      { icon: 'check', title: 'Keyboard friendly', text: 'Every move also has a keyboard-accessible control.' }
    ]
  },
  {
    path: '/calendar',
    label: 'Calendar',
    icon: 'calendar-days',
    eyebrow: 'Planning',
    title: 'Calendar',
    description: 'See deadlines and upcoming work in a monthly view.',
    preview: [
      { icon: 'calendar-days', title: 'Monthly grid', text: 'A clean month view with simple navigation.' },
      { icon: 'clock-3', title: 'Due dates', text: 'Task deadlines marked directly on their day.' },
      { icon: 'calendar-check', title: 'Upcoming', text: 'Quick access to what is due next.' }
    ]
  },
  {
    path: '/analytics',
    label: 'Analytics',
    icon: 'bar-chart-3',
    eyebrow: 'Insights',
    title: 'Analytics',
    description: 'Understand how work is moving across your workspace.',
    preview: [
      { icon: 'bar-chart-3', title: 'Completion stats', text: 'Completed versus pending work at a glance.' },
      { icon: 'chart-line', title: 'Trends', text: 'A simple, dependency-free productivity chart.' },
      { icon: 'monitor', title: 'Overview', text: 'Key metrics summarized in one place.' }
    ]
  },
  {
    path: '/settings',
    label: 'Settings',
    icon: 'settings',
    eyebrow: 'Preferences',
    title: 'Settings',
    description: 'Personalize how TaskFlow looks and behaves.',
    preview: []
  }
];

export const routes = ROUTES;

let hasRendered = false;

/** Returns the current hash path, defaulting to the dashboard. */
export function getActivePath() {
  const raw = window.location.hash.replace(/^#/, '');
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return path && path !== '/' ? path : DEFAULT_PATH;
}

/** Navigates to a route without duplicating entries for the same page. */
export function navigate(path) {
  const target = path.startsWith('/') ? path : `/${path}`;
  if (getActivePath() !== target) window.location.hash = `#${target}`;
}

/** Allows future page modules to replace a preview renderer. */
export function registerRoute(path, renderer) {
  const route = ROUTES.find((item) => item.path === path);
  if (route) route.render = renderer;
}

function renderPageHeader(route) {
  const action = route.action
    ? `<button class="btn btn--primary" type="button" disabled title="${route.action.title}">${icon(route.action.icon)}${route.action.label}</button>`
    : '';

  return `
    <header class="page-header">
      <div>
        <p class="page-header__eyebrow">${route.eyebrow}</p>
        <h1 class="page-header__title" id="page-title">${route.title}</h1>
        <p class="page-header__description">${route.description}</p>
      </div>
      ${action}
    </header>`;
}

function renderPreview(route) {
  const cards = route.preview.map((item) => `
    <article class="card preview-card">
      <span class="preview-card__icon">${icon(item.icon)}</span>
      <h2 class="preview-card__title">${item.title}</h2>
      <p class="preview-card__text">${item.text}</p>
      <div class="preview-card__lines" aria-hidden="true">
        <span class="skeleton skeleton--line skeleton--w-72"></span>
        <span class="skeleton skeleton--line skeleton--w-48"></span>
      </div>
    </article>`).join('');

  return `
    <section class="page" aria-labelledby="page-title">
      ${renderPageHeader(route)}
      <div class="demo-note">
        ${icon('info')}
        <span>Preview layout — data and interactions for this page arrive in the next phase.</span>
      </div>
      <div class="preview-grid">${cards}</div>
    </section>`;
}

function renderThemeOption(value, iconName, label, hint) {
  return `
    <button class="theme-option" type="button" role="radio" data-theme-option="${value}" aria-checked="false">
      <span class="theme-option__icon">${icon(iconName)}</span>
      <span class="theme-option__label">${label}</span>
      <span class="theme-option__hint">${hint}</span>
    </button>`;
}

/** Settings already includes a working theme preference (part of Phase 1). */
function renderSettings(route) {
  return `
    <section class="page" aria-labelledby="page-title">
      ${renderPageHeader(route)}
      <div class="card settings-card">
        <div class="card__header">
          <h2 class="card__title">Appearance</h2>
          <span class="badge badge--accent">Saved on this device</span>
        </div>
        <div class="card__body">
          <p class="settings-card__description">Choose how TaskFlow looks. System follows your device setting automatically.</p>
          <div class="theme-options" role="radiogroup" aria-label="Theme preference">
            ${renderThemeOption('light', 'sun', 'Light', 'Bright and clean')}
            ${renderThemeOption('dark', 'moon', 'Dark', 'Easy on the eyes')}
            ${renderThemeOption('system', 'monitor', 'System', 'Match your device')}
          </div>
        </div>
      </div>
      <div class="card settings-card">
        <div class="card__header"><h2 class="card__title">Application preferences</h2></div>
        <div class="card__body">
          <p class="settings-card__description">Additional workspace preferences will be added alongside task management.</p>
          <span class="badge">Coming soon</span>
        </div>
      </div>
    </section>`;
}

export function renderCurrentRoute() {
  const path = getActivePath();
  const route = ROUTES.find((item) => item.path === path) || ROUTES.find((item) => item.path === DEFAULT_PATH);
  const container = document.querySelector('[data-route-outlet] .page-container');
  if (!container) return;

  const term = getSearchTerm();
  const isSearch = term.length > 0;

  container.innerHTML = isSearch
    ? renderSearchResultsPage(term)
    : typeof route.render === 'function'
      ? route.render(route)
      : route.path === '/settings' ? renderSettings(route) : renderPreview(route);

  document.title = isSearch ? `Search results · TaskFlow` : `${route.title} · TaskFlow`;

  document.querySelectorAll('.nav-link').forEach((link) => {
    const isActive = link.getAttribute('href') === `#${route.path}`;
    link.classList.toggle('is-active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const topbarTitle = document.querySelector('[data-topbar-title]');
  if (topbarTitle) topbarTitle.textContent = route.label;

  const main = document.querySelector('[data-route-outlet]');
  const searchInput = document.querySelector('[data-search-input]');
  const searchFocused = searchInput && document.activeElement === searchInput;
  if (main) {
    main.scrollTop = 0;
    // Never steal focus from the topbar search while the user is typing.
    if (hasRendered && !searchFocused) main.focus({ preventScroll: true });
  }
  hasRendered = true;

  initIcons(container);

  // Re-rendered Settings controls need their checked state restored.
  if (window.TaskFlowTheme && typeof window.TaskFlowTheme.sync === 'function') {
    window.TaskFlowTheme.sync();
  }
}

/** Attaches route listeners and performs the initial render. */
export function startRouter() {
  let searchActive = hasActiveSearch();

  window.addEventListener('hashchange', () => {
    searchActive = hasActiveSearch();
    renderCurrentRoute();
  });

  // Keep the outlet on the results view while a search is active, and restore
  // the normal route as soon as the query is cleared.
  subscribe(() => {
    const active = hasActiveSearch();
    if (active || active !== searchActive) renderCurrentRoute();
    searchActive = active;
  });

  bindSearchResultEvents();
  renderCurrentRoute();
}
