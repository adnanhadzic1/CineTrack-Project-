/**
 * App state (Milestone 4): a copy of the logged-in user's data, loaded from the REST API.
 *
 * loadAppData() fills it after login (and after a page refresh while the token is still valid).
 * Every action below first sends an AJAX request; only when the backend answers with success is the local
 * copy updated, so the screen always shows what is really stored in the database.
 * The views read the data synchronously through the small selector functions.
 */
import { apiRequest } from './services/api-service.js';

export const STATUSES = [
  { value: 'planned',   label: 'Planned' },
  { value: 'watching',  label: 'Watching' },
  { value: 'completed', label: 'Completed' },
];
export const statusLabel = (value) => STATUSES.find((s) => s.value === value)?.label ?? value;

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';

export const state = {
  user: null,        // the logged-in user from GET /auth/me: { id, name, email, role, isActive, createdAt }
  loaded: false,     // true once loadAppData() has finished
  genres: [],
  titles: [],        // every title, each with genreIds (from GET /title-genres)
  watchlist: [],     // the logged-in user's own watchlist items
  reviews: [],       // the logged-in user's own reviews
};

// ---- tiny publish/subscribe so the navigation can refresh counts and the user chip ----
const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const notify = () => listeners.forEach((fn) => fn());

// ---- turning API rows into what the views use ----
/** A stable colour for the poster placeholder, so a title looks the same on every page. */
const hueFor = (id) => (Number(id) * 47) % 360;

export function posterUrlOf(posterPath) {
  if (!posterPath) return null;
  return posterPath.startsWith('/') ? `${TMDB_IMAGE_BASE}${posterPath}` : posterPath;
}

function toTitle(row, genreIds = []) {
  return {
    id: row.id, tmdbId: row.tmdbId, mediaType: row.mediaType, title: row.title, releaseDate: row.releaseDate,
    posterPath: row.posterPath, posterUrl: posterUrlOf(row.posterPath), hue: hueFor(row.id), createdAt: row.createdAt,
    genreIds: row.genres ? row.genres.map((g) => g.id) : genreIds,
  };
}
const toWatchItem = (row) => ({ ...row, progressNote: row.progressNote ?? '', addedAt: row.createdAt });
const toReview = (row) => ({ ...row, text: row.body });

// ---- loading ----
/** Loads everything the app needs for the logged-in user. Throws an ApiError when a request fails. */
export async function loadAppData() {
  const [user, genres, titles, links] = await Promise.all([
    apiRequest('/auth/me'), apiRequest('/genres'), apiRequest('/titles'), apiRequest('/title-genres'),
  ]);
  // The backend uses the user id from the token, so these return only the user's own rows.
  const [watchlist, reviews] = await Promise.all([
    apiRequest('/watchlist-items'), apiRequest(`/reviews?userId=${user.id}`),
  ]);

  const genreIdsByTitle = new Map();
  links.forEach(({ titleId, genreId }) => genreIdsByTitle.set(titleId, [...(genreIdsByTitle.get(titleId) ?? []), genreId]));

  Object.assign(state, {
    user,
    genres,
    titles: titles.map((t) => toTitle(t, genreIdsByTitle.get(t.id) ?? [])),
    watchlist: watchlist.map(toWatchItem),
    reviews: reviews.map(toReview),
    loaded: true,
  });
  notify();
}

/** Forget everything (log out or session expired). */
export function clearAppData() {
  Object.assign(state, { user: null, loaded: false, genres: [], titles: [], watchlist: [], reviews: [] });
  notify();
}

export const isAdmin = () => state.user?.role === 'admin';

// ---- selectors ----
export const getTitle = (id) => state.titles.find((t) => t.id === Number(id));
export const getGenreName = (id) => state.genres.find((g) => g.id === id)?.name;
export const genreNamesOf = (title) => title.genreIds.map(getGenreName).filter(Boolean);
export const getWatchItemByTitle = (titleId) => state.watchlist.find((w) => w.titleId === Number(titleId));
export const getReviewByTitle = (titleId) => state.reviews.find((r) => r.titleId === Number(titleId));
export const releaseYear = (title) => (title.releaseDate ? title.releaseDate.slice(0, 4) : 'Unknown year');

export function watchlistStats() {
  const count = (status) => state.watchlist.filter((w) => w.status === status).length;
  return {
    total: state.watchlist.length,
    planned: count('planned'),
    watching: count('watching'),
    completed: count('completed'),
    reviews: state.reviews.length,
  };
}

/** Text for a "watching" title, or '' when no progress has been logged yet. */
export function progressSummary(item) {
  if (item.progressNote) return item.progressNote;
  if (item.progressPct > 0) return `${item.progressPct}% watched`;
  return '';
}

// ---- watchlist actions (POST / PUT / DELETE /watchlist-items) ----
export async function addToWatchlist(titleId, status = 'planned') {
  const row = await apiRequest('/watchlist-items', { method: 'POST', body: { titleId: Number(titleId), status } });
  const item = toWatchItem(row);
  state.watchlist.push(item);
  notify();
  return item;
}

export async function setWatchStatus(itemId, status) {
  const current = state.watchlist.find((w) => w.id === Number(itemId));
  const body = { status };
  // A finished title that is watched again starts from the beginning.
  if (status === 'watching' && current?.status === 'completed') Object.assign(body, { progressPct: 0, progressNote: null });
  if (status === 'planned') body.progressNote = null;
  const item = toWatchItem(await apiRequest(`/watchlist-items/${Number(itemId)}`, { method: 'PUT', body }));
  state.watchlist = state.watchlist.map((w) => (w.id === item.id ? item : w));
  notify();
  return item;
}

export async function removeFromWatchlist(itemId) {
  await apiRequest(`/watchlist-items/${Number(itemId)}`, { method: 'DELETE' });
  state.watchlist = state.watchlist.filter((w) => w.id !== Number(itemId));
  notify();
}

// ---- review actions (POST / PUT / DELETE /reviews) ----
export async function saveReview({ id, titleId, rating, text }) {
  const row = id
    ? await apiRequest(`/reviews/${Number(id)}`, { method: 'PUT', body: { rating, body: text } })
    : await apiRequest('/reviews', { method: 'POST', body: { titleId: Number(titleId), rating, body: text } });
  const review = toReview(row);
  state.reviews = [...state.reviews.filter((r) => r.id !== review.id), review];
  notify();
  return review;
}

export async function deleteReview(id) {
  await apiRequest(`/reviews/${Number(id)}`, { method: 'DELETE' });
  state.reviews = state.reviews.filter((r) => r.id !== Number(id));
  notify();
}

// ---- own account (PUT /auth/me) ----
export async function saveProfile({ name, email }) {
  state.user = await apiRequest('/auth/me', { method: 'PUT', body: { name, email } });
  notify();
}

export async function changePassword(currentPassword, newPassword) {
  await apiRequest('/auth/me', { method: 'PUT', body: { currentPassword, newPassword } });
}

// ---- external API (TMDB through our backend) ----
export function searchTmdb(query) {
  return apiRequest(`/external/titles/search?query=${encodeURIComponent(query)}`);
}

export function tmdbDetails(title) {
  return apiRequest(`/external/titles/${title.mediaType}/${title.tmdbId}`);
}

/** Copies a TMDB result into CineTrack (or finds it, if it is already there) and returns the local title. */
export async function importTmdbTitle(mediaType, tmdbId) {
  const title = toTitle(await apiRequest('/external/titles/import', { method: 'POST', body: { mediaType, tmdbId } }));
  state.titles = [...state.titles.filter((t) => t.id !== title.id), title];
  notify();
  return title;
}

// ---- catalogue changes made in the admin panel ----
/** Reloads titles and genres after an admin changed them, so every page shows the new catalogue. */
export async function reloadCatalogue() {
  const [genres, titles, links] = await Promise.all([apiRequest('/genres'), apiRequest('/titles'), apiRequest('/title-genres')]);
  const genreIdsByTitle = new Map();
  links.forEach(({ titleId, genreId }) => genreIdsByTitle.set(titleId, [...(genreIdsByTitle.get(titleId) ?? []), genreId]));
  state.genres = genres;
  state.titles = titles.map((t) => toTitle(t, genreIdsByTitle.get(t.id) ?? []));
  // A deleted title also removes the user's own watchlist items and reviews (ON DELETE CASCADE in the database).
  const ids = new Set(state.titles.map((t) => t.id));
  state.watchlist = state.watchlist.filter((w) => ids.has(w.titleId));
  state.reviews = state.reviews.filter((r) => ids.has(r.titleId));
  notify();
}

/** Reloads the logged-in user's own watchlist and reviews (after an admin changed someone's data). */
export async function reloadOwnData() {
  const [watchlist, reviews] = await Promise.all([apiRequest('/watchlist-items'), apiRequest(`/reviews?userId=${state.user.id}`)]);
  state.watchlist = watchlist.map(toWatchItem);
  state.reviews = reviews.map(toReview);
  notify();
}
