/**
 * Lucide integration with a small inline-SVG fallback.
 *
 * The vendored UMD build replaces every <i data-lucide="name"> element with an
 * SVG. If that build is unavailable, the fallback keeps the interface usable.
 */

const FALLBACK_PATHS = {
  'layout-dashboard': '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  'list-todo': '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  'kanban': '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="16" rx="1"/>',
  'calendar-days': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  'bar-chart-3': '<path d="M3 21h18M6 21v-7M12 21V6M18 21v-10"/>',
  'settings': '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  'search': '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  'moon': '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  'monitor': '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/>',
  'menu': '<path d="M4 6h16M4 12h16M4 18h16"/>',
  'panel-left-close': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m5-11 2 2-2 2"/>',
  'panel-left-open': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m5-11-2 2 2 2"/>',
  'more-horizontal': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  'bell': '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'arrow-right': '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  'sparkles': '<path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  'clock-3': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'circle-check': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  'circle-alert': '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  'circle-dashed': '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/>',
  'triangle-alert': '<path d="M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  'calendar-check': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-11 5 2 2 4-4"/>',
  'chart-line': '<path d="M3 3v18h18M7 15l4-5 4 3 5-7"/>',
  'sliders-horizontal': '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  'columns-3': '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="4" height="12" rx="1"/><rect x="16" y="3" width="5" height="16" rx="1"/>',
  'table-2': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  'inbox': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 14h4l2 3h6l2-3h4"/>',
  'plus': '<path d="M12 5v14M5 12h14"/>',
  'x': '<path d="M18 6 6 18M6 6l12 12"/>',
  'check': '<path d="m5 12 5 5L20 7"/>'
};

const GENERIC_FALLBACK = '<circle cx="12" cy="12" r="8"/><path d="M12 8v4M12 15h.01"/>';

/** Returns the markup for a single icon placeholder. */
export function icon(name, extraClass = '') {
  const classes = ['tf-icon', extraClass].filter(Boolean).join(' ');
  return `<i data-lucide="${name}" class="${classes}" aria-hidden="true"></i>`;
}

function fallbackSvg(name) {
  const paths = FALLBACK_PATHS[name] || GENERIC_FALLBACK;
  return `<svg class="lucide lucide-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/** Replaces icon placeholders inside a root element (or the document). */
export function initIcons(root = document) {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    // Lucide scans the document and uses data-lucide as the name attribute.
    window.lucide.createIcons({ nameAttr: 'data-lucide' });
    return;
  }

  root.querySelectorAll('i[data-lucide]').forEach((element) => {
    element.outerHTML = fallbackSvg(element.getAttribute('data-lucide'));
  });
}

export function refreshIcons(root = document) {
  initIcons(root);
}

// theme.js is a classic script, so expose the helper it needs on the same global.
window.TaskFlowIcons = { icon, initIcons, refreshIcons };
