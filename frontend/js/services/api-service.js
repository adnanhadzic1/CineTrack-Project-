/**
 * API service (Milestone 4). ONLY files in js/services/ and js/state.js talk to the backend:
 *
 *   view -> state.js / this file -> fetch() (AJAX) -> FlightPHP route -> middleware -> service -> DAO -> MySQL
 *
 * Every request goes through apiRequest(), which
 *   - adds the JWT in the header  Authorization: Bearer <token>  when the user is logged in,
 *   - turns every error answer into an ApiError with the HTTP status and the backend's message,
 *   - on 401 with a token (expired, invalid, account deactivated): forgets the token and opens the login page.
 * A 403 is NOT handled here: the caller shows a permission message (see showError() in components/toast.js).
 *
 * Where the token is kept: localStorage, so a page refresh keeps you logged in until the token expires
 * (jwt.ttl_seconds on the server, 1 hour by default). Log out removes it. Because any script on the page could
 * read localStorage, the app never inserts unescaped user text into the page (see esc() in utils/dom.js).
 */

export const API_CONFIG = {
  baseUrl: 'http://localhost:8001', // the FlightPHP backend (php -S localhost:8001 -t backend/public)
};

const TOKEN_KEY = 'cinetrack.token';

export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;           // 0 = the backend could not be reached
    this.fieldErrors = fieldErrors; // for 400 answers, e.g. { email: 'must be a valid e-mail address' }
  }
}

// ---- token ----
export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function saveToken(token) {
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* storage blocked: the login lasts until the page is closed */ }
}
export function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* nothing to remove */ }
}

// app.js registers what should happen when the session ends (clear the data, show the login page).
let onSessionExpired = () => {};
export function setSessionExpiredHandler(handler) { onSessionExpired = handler; }

/**
 * Sends one AJAX request and returns the "data" part of the answer {"success": true, "data": ..., "message": ...}.
 *   const titles = await apiRequest('/titles');
 *   const item = await apiRequest('/watchlist-items', { method: 'POST', body: { titleId: 5 } });
 */
export async function apiRequest(path, { method = 'GET', body = null } = {}) {
  const token = getToken();
  const headers = { Accept: 'application/json' };
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_CONFIG.baseUrl}${path}`, { method, headers, body: body !== null ? JSON.stringify(body) : null });
  } catch {
    throw new ApiError('The CineTrack server is not reachable. Check that the backend is running and try again.', 0);
  }

  const json = await response.json().catch(() => null);
  if (response.ok && json?.success) return json.data;

  const error = new ApiError(json?.message || `Request failed with status ${response.status}`, response.status, json?.errors ?? {});
  if (response.status === 401 && token) {
    // The token was sent but refused: the session is over. A wrong password at login (no token sent) is not this case.
    clearToken();
    error.sessionExpired = true;
    onSessionExpired(error.message);
  }
  throw error;
}

// ---- authentication ----
export async function login(email, password) {
  const data = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
  saveToken(data.token);
  return data.user;
}

export async function register(name, email, password) {
  const data = await apiRequest('/auth/register', { method: 'POST', body: { name, email, password } });
  saveToken(data.token);
  return data.user;
}

/** A JWT cannot be cancelled on the server; logging out means forgetting it. */
export function logout() {
  clearToken();
}
