/** Application bootstrap: wires the shell, router and icons together. */

import { initIcons } from './icons.js';
import { initShell } from './shell.js';
import { startRouter } from './router.js';
// Registers the Phase 2 dashboard renderer before the router starts.
import './pages/dashboard.js';

function bootstrap() {
  initShell();
  startRouter();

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
