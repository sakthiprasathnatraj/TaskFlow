/**
 * Application shell behavior: sidebar collapse, mobile navigation, topbar
 * search, notifications and the local profile menu.
 *
 * All three previously inert topbar features read from the shared store. No
 * task or profile data is duplicated here.
 */

import { icon, initIcons } from './icons.js';
import { routes } from './router.js';
import { escapeHtml, openModal, showToast } from './ui.js';
import {
  getDisplayName,
  getInitials,
  getSearchTerm,
  getTasks,
  hasActiveSearch,
  loadPreference,
  savePreference,
  setDisplayName,
  setFilters,
  subscribe
} from './store.js';
import { referenceDate } from './taskView.js';

const MOBILE_BREAKPOINT = 900;
const SEARCH_DEBOUNCE_MS = 350;

let activePopover = null;
let popoversBound = false;
let storeSubscribed = false;
let searchTimer = null;
let searchSequence = 0;

export function initShell() {
  renderNavigation();
  restoreSidebarState();
  bindShellControls();
  bindSearchShortcut();
  bindTopbarFeatures();

  renderProfileIdentity();
  refreshNotifications();
  ensureStoreSubscription();

  initIcons();
}

/** Builds the primary navigation from the single route table. */
function renderNavigation() {
  const list = document.querySelector('[data-nav-list]');
  if (!list) return;

  list.innerHTML = routes.map((route) => `
    <li>
      <a class="nav-link" href="#${route.path}" data-route="${route.path}" title="${route.label}">
        ${icon(route.icon)}
        <span class="nav-link__label">${route.label}</span>
      </a>
    </li>`).join('');
}

function restoreSidebarState() {
  const collapsed = loadPreference('sidebarCollapsed', false) === true;
  document.documentElement.setAttribute('data-sidebar', collapsed ? 'collapsed' : 'expanded');
  updateCollapseButton(collapsed);
}

function updateCollapseButton(collapsed) {
  const button = document.querySelector('[data-sidebar-toggle]');
  if (!button) return;
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  button.setAttribute('aria-label', label);
  button.setAttribute('title', label);
}

function setCollapsed(collapsed) {
  document.documentElement.setAttribute('data-sidebar', collapsed ? 'collapsed' : 'expanded');
  savePreference('sidebarCollapsed', collapsed);
  updateCollapseButton(collapsed);
}

function setMobileNavOpen(open) {
  const root = document.documentElement;
  const backdrop = document.querySelector('[data-sidebar-backdrop]');
  const toggle = document.querySelector('[data-mobile-nav-toggle]');

  if (open) root.setAttribute('data-mobile-nav', 'open');
  else root.removeAttribute('data-mobile-nav');

  if (backdrop) backdrop.hidden = !open;
  if (toggle) toggle.setAttribute('aria-expanded', String(open));
}

function isMobile() {
  return window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`).matches;
}

function bindShellControls() {
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    if (target.closest('[data-mobile-nav-toggle]')) {
      setMobileNavOpen(document.documentElement.getAttribute('data-mobile-nav') !== 'open');
      return;
    }

    if (target.closest('[data-sidebar-toggle]')) {
      if (isMobile()) setMobileNavOpen(false);
      else setCollapsed(document.documentElement.getAttribute('data-sidebar') !== 'collapsed');
      return;
    }

    if (target.closest('[data-sidebar-backdrop]')) {
      setMobileNavOpen(false);
      return;
    }

    if (target.closest('.nav-link') && isMobile()) setMobileNavOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setMobileNavOpen(false);
  });

  window.addEventListener('resize', () => {
    if (!isMobile()) setMobileNavOpen(false);
  });
}

/* ---------- Global search ---------- */

function cancelPendingSearch() {
  if (searchTimer !== null) {
    window.clearTimeout(searchTimer);
    searchTimer = null;
  }
  // Also invalidates a callback that survives clearTimeout.
  searchSequence += 1;
}

function applySearch(value) {
  setFilters({ search: value });
}

function scheduleSearch(input, value) {
  cancelPendingSearch();
  const sequence = searchSequence;

  searchTimer = window.setTimeout(() => {
    searchTimer = null;
    // Ignore superseded timers so stale queries cannot replace newer results.
    if (sequence !== searchSequence || input.value !== value) return;
    applySearch(value);
  }, SEARCH_DEBOUNCE_MS);
}

function commitSearch(input) {
  cancelPendingSearch();
  applySearch(input.value);
}

function clearSearch({ blur = false } = {}) {
  cancelPendingSearch();
  const input = document.querySelector('[data-search-input]');
  if (input && input.value !== '') input.value = '';
  setFilters({ search: '' });
  if (blur && input) input.blur();
}

/** "/" focuses search; Enter commits now; Escape clears and closes panels. */
function bindSearchShortcut() {
  const input = document.querySelector('[data-search-input]');
  if (!input) return;

  document.addEventListener('input', (event) => {
    if (event.target === input) scheduleSearch(input, input.value);
  });

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (target && typeof target.closest === 'function' && target.closest('[data-search-input]')) {
      input.focus();
    }
  });

  document.addEventListener('keydown', (event) => {
    const active = document.activeElement;
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT' ||
      active.isContentEditable
    );

    if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      input.focus();
      return;
    }

    if (event.key === 'Enter' && (active === input || event.target === input)) {
      event.preventDefault();
      commitSearch(input);
      return;
    }

    if (event.key !== 'Escape') return;

    let handled = false;
    if (active === input || event.target === input) {
      clearSearch();
      handled = true;
    }
    if (closeOpenPopovers()) handled = true;
    if (handled) event.preventDefault();
  });
}

/* ---------- Shared topbar popovers ---------- */

function getPopover(name) {
  const attribute = `data-${name}-panel`;
  let panel = document.querySelector(`[${attribute}]`);

  if (!panel) {
    panel = document.createElement('div');
    panel.className = `header-popover ${name}-panel`;
    panel.setAttribute(attribute, '');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', name === 'notifications' ? 'Task notifications' : 'Profile menu');
    panel.hidden = true;
    document.body.appendChild(panel);
  }

  return panel;
}

function positionPopover(panel, trigger) {
  panel.style.top = '62px';
  panel.style.right = '12px';

  if (!trigger || typeof trigger.getBoundingClientRect !== 'function') return;
  const rect = trigger.getBoundingClientRect();
  if (!rect) return;

  panel.style.top = `${rect.bottom + 8}px`;
  panel.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;
}

function setPopoverTriggers(name, expanded) {
  const selector = name === 'notifications' ? '[data-notifications]' : '[data-profile-menu]';
  document.querySelectorAll(selector).forEach((trigger) => {
    trigger.setAttribute('aria-expanded', String(expanded));
  });
}

function closeOpenPopovers() {
  if (!activePopover) return false;

  const panel = document.querySelector(`[data-${activePopover}-panel]`);
  if (panel) panel.hidden = true;
  setPopoverTriggers(activePopover, false);
  activePopover = null;
  return true;
}

function togglePopover(name, trigger) {
  if (activePopover === name) {
    closeOpenPopovers();
    return;
  }

  closeOpenPopovers();

  const panel = getPopover(name);
  if (name === 'notifications') renderNotifications(panel);
  else renderProfileMenu(panel);

  panel.hidden = false;
  positionPopover(panel, trigger);
  activePopover = name;
  setPopoverTriggers(name, true);
  initIcons(panel);
}

function bindTopbarFeatures() {
  if (popoversBound) return;
  popoversBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    const bell = target.closest('[data-notifications]');
    if (bell) {
      togglePopover('notifications', bell);
      return;
    }

    const profile = target.closest('[data-profile-menu]');
    if (profile) {
      togglePopover('profile', profile);
      return;
    }

    if (target.closest('[data-change-name]')) {
      closeOpenPopovers();
      openNameModal();
      return;
    }

    if (!activePopover) return;
    const panel = document.querySelector(`[data-${activePopover}-panel]`);
    if (panel && typeof panel.contains === 'function' && panel.contains(target)) return;
    closeOpenPopovers();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!target || typeof target.matches !== 'function') return;
    if ((event.key === 'Enter' || event.key === ' ') && target.matches('.profile[role="button"]')) {
      event.preventDefault();
      togglePopover('profile', target);
    }
  });

  window.addEventListener('hashchange', () => closeOpenPopovers());
}

function ensureStoreSubscription() {
  if (storeSubscribed) return;
  storeSubscribed = true;
  subscribe(() => {
    renderProfileIdentity();
    refreshNotifications();
  });
}

/* ---------- Notifications derived from real tasks ---------- */

function formatDateOnly(value) {
  const [year, month, day] = String(value).split('-').map(Number);
  if (!year || !month || !day) return String(value);
  return new Date(Date.UTC(year, month - 1, day))
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Builds task alerts only from existing task data; no synthetic items. */
export function deriveNotifications(tasks = [], reference = referenceDate()) {
  const today = String(reference).slice(0, 10);
  const cutoffDate = new Date(`${today}T00:00:00Z`);
  if (Number.isNaN(cutoffDate.getTime())) return [];

  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 6);
  const cutoff = cutoffDate.toISOString().slice(0, 10);
  const notifications = [];

  tasks.forEach((task) => {
    const title = String(task.title || 'Untitled task');
    const dueDate = String(task.dueDate || '');

    if (task.status !== 'completed' && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      if (dueDate === today) {
        notifications.push({
          id: `due-${task.id}`,
          tone: 'info',
          iconName: 'calendar-check',
          label: 'Due today',
          title,
          meta: 'Finish this task today',
          sortKey: dueDate
        });
      } else if (dueDate < today) {
        notifications.push({
          id: `overdue-${task.id}`,
          tone: 'danger',
          iconName: 'triangle-alert',
          label: 'Overdue',
          title,
          meta: `Was due ${formatDateOnly(dueDate)}`,
          sortKey: dueDate
        });
      }
    }

    const updatedAt = String(task.updatedAt || '').slice(0, 10);
    if (task.status === 'completed' && updatedAt && updatedAt >= cutoff && updatedAt <= today) {
      notifications.push({
        id: `completed-${task.id}`,
        tone: 'success',
        iconName: 'circle-check',
        label: 'Recently completed',
        title,
        meta: 'Marked complete in the last 7 days',
        sortKey: updatedAt
      });
    }
  });

  const rank = { danger: 0, info: 1, success: 2 };
  return notifications
    .sort((left, right) => (
      (rank[left.tone] - rank[right.tone]) || String(right.sortKey).localeCompare(String(left.sortKey))
    ))
    .slice(0, 12);
}

function renderNotifications(panel, notifications = deriveNotifications(getTasks())) {
  const count = notifications.length;

  panel.innerHTML = `
    <div class="header-popover__header">
      <h2 class="header-popover__title" id="notifications-title">Notifications</h2>
      <span class="badge${count ? ' badge--accent' : ''}">${count}</span>
    </div>
    <div class="header-popover__body">
      ${count === 0
        ? '<p class="empty-state">You\'re all caught up. No task alerts right now.</p>'
        : `<ul class="notification-list">${notifications.map((notification) => `
            <li class="notification-item notification-item--${notification.tone}">
              <span class="notification-item__icon">${icon(notification.iconName)}</span>
              <span class="notification-item__body">
                <span class="notification-item__title">${escapeHtml(notification.label)} · ${escapeHtml(notification.title)}</span>
                <span class="notification-item__meta">${escapeHtml(notification.meta)}</span>
              </span>
            </li>`).join('')}</ul>`}
    </div>`;
}

/** Keeps the bell badge and open panel in sync with the shared task list. */
export function refreshNotifications() {
  const notifications = deriveNotifications(getTasks());
  const count = notifications.length;

  const badge = document.querySelector('[data-notification-badge]');
  if (badge) {
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.hidden = count === 0;
  }

  // The old dot was a static placeholder; the count badge now carries meaning.
  const dot = document.querySelector('.notification-dot');
  if (dot) dot.hidden = true;

  const bell = document.querySelector('[data-notifications]');
  if (bell) {
    bell.setAttribute('aria-label', count === 0
      ? 'Notifications, no new alerts'
      : `Notifications, ${count} alert${count === 1 ? '' : 's'}`);
  }

  const panel = document.querySelector('[data-notifications-panel]');
  if (panel && !panel.hidden) renderNotifications(panel, notifications);
}

/* ---------- Local profile and display name ---------- */

/** Applies the stored display name everywhere it appears in the shell. */
export function renderProfileIdentity() {
  const name = getDisplayName();
  const initials = getInitials(name);

  document.querySelectorAll('.profile__name, .profile-chip__name').forEach((element) => {
    element.textContent = name;
  });

  document.querySelectorAll('.profile .avatar, .profile-chip .avatar').forEach((element) => {
    element.textContent = initials;
  });

  document.querySelectorAll('[data-profile-menu]').forEach((element) => {
    const isSidebarButton = element.tagName === 'BUTTON' && !element.classList.contains('profile-chip');
    element.setAttribute('aria-label', isSidebarButton ? 'Account menu' : `Account: ${name}`);
  });
}

function renderProfileMenu(panel) {
  const name = getDisplayName();

  panel.innerHTML = `
    <div class="header-popover__header">
      <div class="profile-menu__identity">
        <span class="avatar avatar--sm" aria-hidden="true">${escapeHtml(getInitials(name))}</span>
        <span class="profile-menu__text">
          <span class="profile-menu__name">${escapeHtml(name)}</span>
          <span class="profile-menu__hint">Demo workspace</span>
        </span>
      </div>
    </div>
    <div class="profile-menu__actions">
      <button class="profile-menu__action" type="button" data-change-name>
        ${icon('settings')}
        <span>Change name</span>
      </button>
    </div>`;
}

function openNameModal() {
  const handle = openModal({
    title: 'Change display name',
    bodyHtml: `
      <form class="quick-create" data-display-name-form>
        <div class="field">
          <label class="field__label" for="display-name-input">Display name</label>
          <input class="field__input" id="display-name-input" name="displayName" type="text"
            maxlength="80" required autocomplete="name" value="${escapeHtml(getDisplayName())}" />
        </div>
        <p class="quick-create__note">${icon('info')}Saved on this device and shown throughout TaskFlow.</p>
        <div class="quick-create__actions">
          <button class="btn btn--primary btn--sm" type="submit">Save name</button>
          <button class="btn btn--ghost btn--sm" type="button" data-display-name-cancel>Cancel</button>
        </div>
      </form>`
  });
  if (!handle) return;

  initIcons(handle.dialog);

  const form = handle.dialog.querySelector('[data-display-name-form]');
  const input = handle.dialog.querySelector('#display-name-input');
  const cancel = handle.dialog.querySelector('[data-display-name-cancel]');
  if (cancel) cancel.addEventListener('click', () => handle.close());

  if (input) {
    input.focus();
    if (typeof input.select === 'function') input.select();
  }

  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;

    const data = new FormData(form);
    const name = String(data.get('displayName') ?? '').trim();
    if (!name) {
      if (input) input.focus();
      showToast('Display name cannot be empty', 'error');
      return;
    }

    try {
      setDisplayName(name);
      handle.close();
      showToast('Display name updated', 'success');
    } catch (error) {
      showToast(error.message || 'Unable to update display name', 'error');
    }
  });
}

export function clearGlobalSearch(options) {
  clearSearch(options);
}

export function activeSearchTerm() {
  return getSearchTerm();
}

export function hasActiveGlobalSearch() {
  return hasActiveSearch();
}
