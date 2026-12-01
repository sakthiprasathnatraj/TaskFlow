/**
 * Central configuration for the frontend.
 *
 * Backend URLs stay configurable without touching backend files. Override before
 * app.js runs, for example:
 *
 *   window.TASKFLOW_CONFIG = {
 *     apiBaseUrl: 'https://api.example.com/api',
 *     useMockData: false
 *   };
 */

const DEFAULTS = Object.freeze({
  appName: 'TaskFlow',
  // Relative by default: the frontend is served by the same Spring Boot app.
  apiBaseUrl: '/api',
  // Until the /api/tasks endpoints exist, pages use the isolated, labeled mock module.
  useMockData: true,
  storageKeys: Object.freeze({
    theme: 'taskflow.theme',
    sidebarCollapsed: 'taskflow.sidebar.collapsed',
    preferences: 'taskflow.preferences'
  })
});

const overrides = (typeof window !== 'undefined' && window.TASKFLOW_CONFIG) || {};

export const CONFIG = Object.freeze({
  ...DEFAULTS,
  ...overrides,
  storageKeys: Object.freeze({
    ...DEFAULTS.storageKeys,
    ...(overrides.storageKeys || {})
  })
});
