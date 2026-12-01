/**
 * Application shell behavior: sidebar collapse, mobile navigation, topbar and
 * the search interface. Search handling itself is wired with task management.
 */

import { icon, initIcons } from './icons.js';
import { routes } from './router.js';
import { loadPreference, savePreference } from './store.js';
import { showToast } from './ui.js';

const MOBILE_BREAKPOINT = 900;

export function initShell() {
  renderNavigation();
  restoreSidebarState();
  bindShellControls();
  bindSearchShortcut();

  // Toast and modal helpers live in ui.js; shell placeholders use them.
  document.querySelectorAll('[data-profile-menu], [data-notifications]').forEach((button) => {
    button.addEventListener('click', () => {
      showToast('This area is available with task management.', 'info');
    });
  });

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

/** Pressing "/" focuses search; Escape leaves it. */
function bindSearchShortcut() {
  const input = document.querySelector('[data-search-input]');
  if (!input) return;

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
    } else if (event.key === 'Escape' && active === input) {
      input.blur();
    }
  });
}
