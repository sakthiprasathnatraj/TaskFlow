/**
 * Theme switcher.
 *
 * Kept as a classic (blocking) script so the stored preference is applied before
 * first paint without any inline JavaScript. It exposes window.TaskFlowTheme for
 * the ES modules and applies the initial theme immediately on load.
 */

(function () {
  'use strict';

  var STORAGE_KEY = 'taskflow.theme';
  var VALID_PREFERENCES = ['light', 'dark', 'system'];
  var mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function readPreference() {
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      return VALID_PREFERENCES.indexOf(stored) !== -1 ? stored : 'system';
    } catch (error) {
      return 'system';
    }
  }

  function resolveTheme(preference) {
    if (preference === 'light' || preference === 'dark') return preference;
    return mediaQuery && mediaQuery.matches ? 'dark' : 'light';
  }

  function syncControls(preference, resolvedTheme) {
    var toggle = document.querySelector('[data-theme-toggle]');
    if (toggle) {
      var label = resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('title', label);
    }

    document.querySelectorAll('[data-theme-option]').forEach(function (option) {
      var isActive = option.getAttribute('data-theme-option') === preference;
      option.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });
  }

  function applyPreference(preference, persist) {
    var normalized = VALID_PREFERENCES.indexOf(preference) !== -1 ? preference : 'system';
    var resolvedTheme = resolveTheme(normalized);

    document.documentElement.setAttribute('data-theme', resolvedTheme);

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, normalized);
      } catch (error) {
        // Preference still applies for this session.
      }
    }

    syncControls(normalized, resolvedTheme);
    return resolvedTheme;
  }

  function getPreference() {
    return readPreference();
  }

  function getTheme() {
    return resolveTheme(readPreference());
  }

  function setTheme(preference) {
    return applyPreference(preference, true);
  }

  function toggleTheme() {
    return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
  }

  function init() {
    syncControls(readPreference(), getTheme());

    // Delegated events keep working when pages are re-rendered by the router.
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;

      if (target.closest('[data-theme-toggle]')) {
        toggleTheme();
        return;
      }

      var option = target.closest('[data-theme-option]');
      if (option) setTheme(option.getAttribute('data-theme-option'));
    });

    if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', function () {
        if (readPreference() === 'system') applyPreference('system', false);
      });
    }
  }

  window.TaskFlowTheme = {
    init: init,
    sync: function () { syncControls(readPreference(), getTheme()); },
    getTheme: getTheme,
    getPreference: getPreference,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    STORAGE_KEY: STORAGE_KEY
  };

  // Apply the stored/system theme before the page paints.
  applyPreference(readPreference(), false);
})();
