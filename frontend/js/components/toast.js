/** Toast notifications. type: 'info' | 'success' | 'error' */
import { esc } from '../utils/dom.js';

export function showToast(message, type = 'info', durationMs = 4500) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-message">${esc(message)}</span>
    <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>`;

  const remove = () => toast.remove();
  toast.querySelector('.toast-close').addEventListener('click', remove);
  root.appendChild(toast);
  if (durationMs > 0) setTimeout(remove, durationMs);
}

/** A saved change (the backend answered with success). */
export const successToast = (message) => showToast(message, 'success');

/**
 * Shows what went wrong with an API request (an ApiError from services/api-service.js).
 *   401 after a token was refused: nothing here, api-service.js already opened the login page with a message
 *   403  a clear "no permission" message
 *   0    the backend is not reachable
 *   else the backend's own message (it never contains technical details)
 */
export function showError(error) {
  if (error?.sessionExpired) return;
  if (error?.status === 403) {
    showToast(`Permission denied: ${error.message}`, 'error', 7000);
    return;
  }
  // A 400 answer lists the problems per field, e.g. {"email": "must be a valid e-mail address"}.
  const fields = Object.entries(error?.fieldErrors ?? {}).map(([field, problem]) => `${field} ${problem}`);
  const text = error?.message || 'Something went wrong. Please try again.';
  showToast(fields.length ? `${text}: ${fields.join('; ')}` : text, 'error', 7000);
}
