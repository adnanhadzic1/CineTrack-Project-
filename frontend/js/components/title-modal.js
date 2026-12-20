/**
 * Title details modal, shared by Dashboard, Discover, Watchlist and Reviews.
 * Our database stores only the basic facts of a title. For a title that came from TMDB (it has a tmdbId),
 * the description, rating, genres and length are loaded live through GET /external/titles/{type}/{tmdbId}.
 */
import { esc, typeLabel } from '../utils/dom.js';
import { icon } from './icons.js';
import { openModal, confirmDialog } from './modal.js';
import { successToast, showError } from './toast.js';
import { posterHtml, ratingPill } from './movie-card.js';
import { openReviewForm } from './review-form.js';
import {
  STATUSES, getTitle, genreNamesOf, getWatchItemByTitle, getReviewByTitle, releaseYear,
  addToWatchlist, setWatchStatus, removeFromWatchlist, tmdbDetails,
} from '../state.js';

const detailsCache = new Map();   // TMDB details already loaded in this visit (key "movie/603")

function lengthText(details) {
  if (!details) return '';
  if (details.mediaType === 'tv') return details.seasons ? ` · ${details.seasons} season${details.seasons === 1 ? '' : 's'}` : '';
  return details.runtimeMinutes ? ` · ${details.runtimeMinutes} min` : '';
}

/** details: TMDB details, 'loading', 'error' or null (a title that was added by hand, without TMDB). */
function detailHtml(title, details) {
  const item = getWatchItemByTitle(title.id);
  const review = getReviewByTitle(title.id);
  const loaded = details && typeof details === 'object';

  const watchControls = item
    ? `<div class="detail-row">
         <label for="detail-status">Status</label>
         <select id="detail-status" data-status-select="${item.id}">
           ${STATUSES.map((s) => `<option value="${s.value}" ${s.value === item.status ? 'selected' : ''}>${s.label}</option>`).join('')}
         </select>
         <button type="button" class="btn btn-ghost btn-sm" data-remove-item="${item.id}">${icon('trash', 16)} Remove</button>
       </div>`
    : `<button type="button" class="btn btn-primary" data-add-title="${title.id}">${icon('plus', 18)} Add to watchlist</button>`;

  const genres = genreNamesOf(title).length ? genreNamesOf(title) : (loaded ? details.genres : []);
  const overview = details === 'loading' ? 'Loading the description from TMDB…'
    : details === 'error' ? 'The description could not be loaded from TMDB right now.'
    : loaded ? (details.overview || 'TMDB has no description for this title.')
    : 'This title was added by hand, so there is no description from TMDB.';

  return `
    <div class="detail">
      <div class="detail-poster">${posterHtml(title)}</div>
      <div class="detail-info">
        <p class="detail-meta">${typeLabel(title.mediaType)} · ${releaseYear(title)}${lengthText(loaded ? details : null)}</p>
        ${loaded && details.rating ? `<p class="detail-rating">${ratingPill(details.rating)} <span class="muted">TMDB rating</span></p>` : ''}
        <ul class="chip-list" aria-label="Genres">${genres.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
        <p class="detail-overview${loaded ? '' : ' muted'}">${esc(overview)}</p>
        <div class="detail-actions">
          ${watchControls}
          <button type="button" class="btn btn-secondary" data-review-title="${title.id}">${icon('edit', 16)} ${review ? 'Edit your review' : 'Write a review'}</button>
        </div>
      </div>
    </div>`;
}

/** onChange is called after anything changes so the page behind the modal can repaint. */
export function openTitleDetails(titleId, onChange = () => {}) {
  const title = getTitle(titleId);
  if (!title) return;
  const key = `${title.mediaType}/${title.tmdbId}`;
  let details = title.tmdbId ? (detailsCache.get(key) ?? 'loading') : null;

  openModal({
    title: title.title,
    size: 'lg',
    bodyHtml: detailHtml(title, details),
    onMount: (dialog) => {
      const body = dialog.querySelector('.modal-body');
      const refresh = (focusSelector) => {
        const current = getTitle(titleId);
        if (!current || !dialog.isConnected) return;
        body.innerHTML = detailHtml(current, details);
        if (focusSelector) body.querySelector(focusSelector)?.focus();
      };

      if (details === 'loading') {
        tmdbDetails(title)
          .then((data) => { detailsCache.set(key, data); details = data; })
          .catch(() => { details = 'error'; })
          .finally(() => refresh(null));
      }

      dialog.addEventListener('click', async (event) => {
        const add = event.target.closest('[data-add-title]');
        if (add) {
          add.disabled = true;
          try {
            await addToWatchlist(titleId);
            successToast(`Added "${title.title}" to your watchlist`);
            onChange();
          } catch (error) {
            showError(error);
          }
          refresh('#detail-status');
          return;
        }
        const remove = event.target.closest('[data-remove-item]');
        if (remove) {
          const ok = await confirmDialog({ title: 'Remove from watchlist?', message: `"${title.title}" will be removed from your watchlist. Your review, if any, is kept.`, confirmLabel: 'Remove' });
          if (ok) {
            try {
              await removeFromWatchlist(remove.dataset.removeItem);
              successToast(`Removed "${title.title}" from your watchlist`);
            } catch (error) {
              showError(error);
            }
            onChange();
          } else {
            openTitleDetails(titleId, onChange); // the confirm dialog replaced this modal, so bring it back
          }
          return;
        }
        const review = event.target.closest('[data-review-title]');
        if (review) openReviewForm({ titleId, onSaved: () => onChange() });
      });

      dialog.addEventListener('change', async (event) => {
        const select = event.target.closest('[data-status-select]');
        if (!select) return;
        const label = select.options[select.selectedIndex].text;
        select.disabled = true;
        try {
          await setWatchStatus(select.dataset.statusSelect, select.value);
          successToast(`Status changed to ${label}`);
          onChange();
        } catch (error) {
          showError(error);
        }
        refresh('#detail-status');
      });
    },
  });
}
