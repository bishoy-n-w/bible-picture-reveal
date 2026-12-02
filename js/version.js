/**
 * Application Version Configuration
 * The Single Canonical Source of Truth for application version across the entire project.
 * No other file needs to manually track or bump this version.
 */
const APP_VERSION = 'v5.23.2';

// Browser Environment: Attach to global window and populate DOM badges automatically
if (typeof window !== 'undefined') {
  window.APP_VERSION = APP_VERSION;
  const setBadges = () => {
    if (typeof document !== 'undefined') {
      document.querySelectorAll('#app-version-badge, #welcome-version-badge, #floating-version-badge').forEach(el => {
        el.textContent = APP_VERSION;
      });
    }
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setBadges);
    } else {
      setBadges();
    }
  }
}

// Node.js Environment: Export for build tools, linters, tests, and scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    VERSION: APP_VERSION.replace(/^v/, ''),
    APP_VERSION: APP_VERSION
  };
}
