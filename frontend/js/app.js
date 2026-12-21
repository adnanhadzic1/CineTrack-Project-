/**
 * CineTrack entry point (Milestone 4: connected to the REST API).
 *
 * Flow: the router reads the URL hash -> app.js checks the login -> picks a view -> the view draws its HTML template
 * (frontend/views/*.html) with the data loaded from the backend and attaches its own event listeners.
 *
 * Route protection in the browser (the backend checks the same rules again on every request):
 *   - every page except Log in and Register needs a login; without a token you are sent to #/login
 *   - #/admin is only drawn for administrators; everybody else sees a 403 page
 *   - when the backend answers 401 (token expired or refused), api-service.js calls handleSessionExpired() below
 */
import { parseHash, startRouter, navigate } from './router.js';
import { renderShell, updateNavigation } from './components/navigation.js';
import { subscribe, state, loadAppData, clearAppData } from './state.js';
import { emptyState, errorState } from './components/feedback.js';
import { closeModal } from './components/modal.js';
import { showToast } from './components/toast.js';
import { loadTemplates } from './services/template-service.js';
import { getToken, logout, setSessionExpiredHandler } from './services/api-service.js';

import { renderLoginView } from '../views/login-view.js';
import { renderRegisterView } from '../views/register-view.js';
import { renderDashboardView } from '../views/dashboard-view.js';
import { renderDiscoverView } from '../views/discover-view.js';
import { renderWatchlistView } from '../views/watchlist-view.js';
import { renderReviewsView } from '../views/reviews-view.js';
import { renderProfileView } from '../views/profile-view.js';
import { renderAdminView } from '../views/admin-view.js';

// layout: 'auth' = full-screen form pages (no login needed), 'app' = sidebar + top bar (login needed)
const ROUTES = {
  '/login':     { title: 'Log in',    layout: 'auth', render: renderLoginView },
  '/register':  { title: 'Register',  layout: 'auth', render: renderRegisterView },
  '/dashboard': { title: 'Dashboard', layout: 'app',  render: renderDashboardView },
  '/discover':  { title: 'Discover',  layout: 'app',  render: renderDiscoverView },
  '/watchlist': { title: 'Watchlist', layout: 'app',  render: renderWatchlistView },
  '/reviews':   { title: 'Reviews',   layout: 'app',  render: renderReviewsView },
  '/profile':   { title: 'Profile',   layout: 'app',  render: renderProfileView },
  '/admin':     { title: 'Admin',     layout: 'app',  render: renderAdminView },
};

const NOT_FOUND = {
  title: 'Page not found',
  layout: 'app',
  render: (container) => {
    container.innerHTML = `<h1 class="page-title">Page not found</h1>${emptyState({
      iconName: 'compass',
      title: 'We could not find that page',
      text: 'The address may be mistyped.',
      actionHtml: '<a class="btn btn-primary" href="#/dashboard">Back to the dashboard</a>',
    })}`;
  },
};

const root = document.getElementById('app');
let currentLayout = null;
let shell = null;
let firstRender = true;

/** Log out: forget the token and the loaded data, then show the login page. */
export function logOut() {
  logout();
  clearAppData();
  showToast('You have been logged out.', 'info');
  navigate('/login');
}

// Called by api-service.js when the backend refuses the token (HTTP 401).
setSessionExpiredHandler((message) => {
  clearAppData();
  closeModal();
  showToast(`${message} Please log in again.`, 'error', 7000);
  if (parseHash().path !== '/login') navigate('/login');
});

function showAuthLayout() {
  if (currentLayout !== 'auth') {
    root.innerHTML = '<main id="main" class="auth-shell" tabindex="-1"></main>';
    currentLayout = 'auth';
    shell = null;
  }
  return root.querySelector('#main');
}

function showAppLayout(path) {
  if (currentLayout !== 'app') {
    shell = renderShell(root, { onLogout: logOut });
    currentLayout = 'app';
  }
  updateNavigation(path);
  shell.closeMobileNav();
  return shell.view;
}

async function renderRoute(route) {
  const definition = ROUTES[route.path] ?? NOT_FOUND;
  closeModal(); // a dialog from the previous page must not stay open on the next one

  if (definition.layout === 'auth') {
    if (getToken() && state.loaded) { navigate('/dashboard'); return; }   // already logged in
    const container = showAuthLayout();
    container.innerHTML = '';
    definition.render(container, route);
    document.title = `${definition.title} · CineTrack`;
    firstRender = false;
    return;
  }

  // Every app page needs a login.
  if (!getToken()) { navigate('/login'); return; }

  if (!state.loaded) {
    // First page after a refresh: load the user and their data from the API before drawing anything.
    const loading = showAuthLayout();
    loading.innerHTML = '<div class="state" role="status"><h3>Loading your CineTrack…</h3></div>';
    try {
      await loadAppData();
    } catch (error) {
      if (error.sessionExpired) return;          // the 401 handler already opened the login page
      loading.innerHTML = errorState({ title: 'CineTrack could not load your data', text: error.message });
      loading.querySelector('[data-retry]').addEventListener('click', () => renderRoute(parseHash()));
      return;
    }
    if (parseHash().path !== route.path) return;  // the user went somewhere else meanwhile
  }

  const container = showAppLayout(route.path);
  container.innerHTML = '';
  definition.render(container, route);
  document.title = `${definition.title} · CineTrack`;

  // Move keyboard/screen-reader focus to the new page heading (but not on the very first load).
  if (!firstRender) {
    window.scrollTo(0, 0);
    const heading = container.querySelector('h1');
    if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
  }
  firstRender = false;
}

// Keep the sidebar counts and user chip up to date whenever the data changes.
subscribe(() => { if (currentLayout === 'app' && state.loaded) updateNavigation(parseHash().path); });

// If a poster image fails to load, remove it so the coloured placeholder shows.
document.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement && event.target.matches('[data-poster-img]')) event.target.remove();
}, true);

// The HTML templates in frontend/views/ are loaded once; after that every page change happens in the browser.
loadTemplates().then(() => startRouter(renderRoute)).catch((error) => {
  root.innerHTML = '<main id="main" class="auth-shell"><p class="noscript">CineTrack could not load its page templates. Please check your connection and reload.</p></main>';
  console.error(error);
});
