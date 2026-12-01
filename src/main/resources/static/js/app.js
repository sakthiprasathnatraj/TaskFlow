/** Application bootstrap: wires the shell, router and icons together. */

import { initIcons } from './icons.js';
import { initShell } from './shell.js';
import { startRouter } from './router.js';
import { getTaskError, loadTasks } from './store.js';
import { showToast } from './ui.js';
// Registers page renderers before the router starts.
import './pages/dashboard.js';
import './pages/tasks.js';
import './pages/board.js';
import './pages/calendar.js';
import './pages/analytics.js';

function bootstrap() {
  initShell();
  startRouter();

  // Shared task state is loaded once; subscribed pages update automatically.
  loadTasks().catch(() => {
    showToast(getTaskError() || 'Unable to load tasks', 'error');
  });

  if (window.TaskFlowTheme && typeof window.TaskFlowTheme.init === 'function') {
    window.TaskFlowTheme.init();
  }

  // Converts any remaining placeholders (shell markup, topbar, page content).
  initIcons();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
