/** Small reusable UI helpers: dialogs, focus trapping and toasts. */

import { icon } from './icons.js';

/** Escapes untrusted text before it is inserted as markup. */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function trapFocus(event, dialog) {
  const focusable = Array.from(dialog.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  ));
  if (focusable.length === 0) return;

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * Opens an accessible modal. bodyHtml/footerHtml must be trusted markup.
 * Returns a handle with close() and the dialog element.
 */
export function openModal({ title, bodyHtml = '', footerHtml = '', onClose } = {}) {
  const host = document.querySelector('[data-modal-host]');
  if (!host) return null;

  host.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        <div class="modal__header">
          <h2 class="modal__title" id="modal-title">${escapeHtml(title || '')}</h2>
          <button class="icon-button" type="button" data-modal-close aria-label="Close dialog">${icon('x')}</button>
        </div>
        <div class="modal__body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal__footer">${footerHtml}</div>` : ''}
      </div>
    </div>`;

  const dialog = host.querySelector('.modal');
  const previousFocus = document.activeElement;
  dialog.focus();

  function close() {
    host.innerHTML = '';
    document.removeEventListener('keydown', keyHandler, true);
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus({ preventScroll: true });
    if (typeof onClose === 'function') onClose();
  }

  function keyHandler(event) {
    if (event.key === 'Escape') close();
    if (event.key === 'Tab') trapFocus(event, dialog);
  }

  host.querySelector('[data-modal-close]').addEventListener('click', close);
  host.querySelector('[data-modal-backdrop]').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) close();
  });
  document.addEventListener('keydown', keyHandler, true);

  return { close, dialog };
}

let toastSequence = 0;

function dismissToast(toast) {
  if (!toast || !toast.isConnected) return;
  toast.classList.add('is-leaving');
  window.setTimeout(() => toast.remove(), 180);
}

/** Shows a transient notification. Types: success, error, info. */
export function showToast(message, type = 'info', duration = 3200) {
  const host = document.querySelector('[data-toast-host]');
  if (!host) return null;

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.id = `toast-${++toastSequence}`;
  toast.setAttribute('role', 'status');

  const iconName = type === 'success' ? 'circle-check' : type === 'error' ? 'circle-alert' : 'info';
  toast.innerHTML = `
    ${icon(iconName)}
    <span>${escapeHtml(message)}</span>
    <button class="icon-button icon-button--sm" type="button" data-toast-dismiss aria-label="Dismiss notification">${icon('x')}</button>`;

  host.appendChild(toast);

  const timer = window.setTimeout(() => dismissToast(toast), duration);
  toast.querySelector('[data-toast-dismiss]').addEventListener('click', () => {
    window.clearTimeout(timer);
    dismissToast(toast);
  });

  // Icons injected after initial render need conversion too.
  if (window.TaskFlowIcons && typeof window.TaskFlowIcons.initIcons === 'function') {
    window.TaskFlowIcons.initIcons(toast);
  }

  return toast;
}
