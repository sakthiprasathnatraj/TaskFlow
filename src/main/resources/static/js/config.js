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
  // Backend mode by default. Enable preview data with:
  //   window.TASKFLOW_CONFIG = { useMockData: true };
  useMockData: false,
  // Local-only display identity; no authentication or backend profile exists.
  defaultDisplayName: 'Alex Morgan',
  storageKeys: Object.freeze({
    theme: 'taskflow.theme',
    sidebarCollapsed: 'taskflow.sidebar.collapsed',
    preferences: 'taskflow.preferences',
    displayName: 'taskflow.profile.displayName'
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
