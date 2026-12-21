/** Watchlist (M4): the logged-in user's own items from GET /watchlist-items; status changes and removal call the API. */
import { esc, mountPage, formatDate, typeLabel } from '../js/utils/dom.js';
import { icon } from '../js/components/icons.js';
import { emptyState } from '../js/components/feedback.js';
import { posterHtml, typeChip } from '../js/components/movie-card.js';
import { confirmDialog } from '../js/components/modal.js';
import { openTitleDetails } from '../js/components/title-modal.js';
import { openReviewForm } from '../js/components/review-form.js';
import { successToast, showError } from '../js/components/toast.js';
import { renderTemplate } from '../js/services/template-service.js';
import {
  STATUSES, state, getTitle, genreNamesOf, releaseYear, statusLabel, watchlistStats, setWatchStatus, removeFromWatchlist,
  progressSummary,
} from '../js/state.js';

export function renderWatchlistView(container, route) {
  const page = mountPage(container);
  const requested = route.query.get('status');
  const view = { status: STATUSES.some((s) => s.value === requested) ? requested : 'all', type: 'all' };

  renderTemplate(page, 'watchlist'); // static layout lives in views/watchlist.html

  const statusBar = page.querySelector('#wl-status');
  const results = page.querySelector('#wl-results');
  const count = page.querySelector('#wl-count');

  // Progress bar for a title being watched. With no progress logged yet, show plain text instead of an empty bar.
  function progressHtml(item, title) {
    const summary = progressSummary(item);
    if (!summary) return '<p class="wl-dates muted">No progress logged yet</p>';
    return `
      <div class="wl-progress">
        <div class="progress" role="progressbar" aria-label="Progress for ${esc(title.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${item.progressPct}"><span style="width:${item.progressPct}%"></span></div>
        <span class="muted">${esc(summary)}</span>
      </div>`;
  }

  function rowHtml(item) {
    const title = getTitle(item.titleId);
    return `
      <li class="wl-row">
        <button type="button" class="wl-poster" data-open-title="${title.id}" aria-label="View details for ${esc(title.title)}">${posterHtml(title)}</button>
        <div class="wl-main">
          <h3 class="wl-title"><button type="button" class="link-btn" data-open-title="${title.id}">${esc(title.title)}</button></h3>
          <p class="wl-meta">${typeChip(title.mediaType)} <span>${releaseYear(title)}</span> <span class="muted">${esc(genreNamesOf(title).join(', '))}</span></p>
          ${item.status === 'watching' ? progressHtml(item, title) : ''}
          <p class="wl-dates muted">Added ${formatDate(item.addedAt)} · Updated ${formatDate(item.updatedAt)}</p>
        </div>
        <div class="wl-controls">
          <label class="visually-hidden" for="st-${item.id}">Status for ${esc(title.title)}</label>
          <select id="st-${item.id}" data-status-select="${item.id}">
            ${STATUSES.map((s) => `<option value="${s.value}" ${s.value === item.status ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
          <button type="button" class="icon-btn" data-review-title="${title.id}" aria-label="Write or edit your review of ${esc(title.title)}" title="Review">${icon('edit', 18)}</button>
          <button type="button" class="icon-btn icon-btn-danger" data-remove-item="${item.id}" aria-label="Remove ${esc(title.title)} from your watchlist" title="Remove">${icon('trash', 18)}</button>
        </div>
      </li>`;
  }

  function paint() {
    const stats = watchlistStats();
    const tabs = [{ value: 'all', label: 'All', n: stats.total }, ...STATUSES.map((s) => ({ ...s, n: stats[s.value] }))];
    statusBar.innerHTML = tabs.map((t) => `<button type="button" data-status="${t.value}" aria-pressed="${t.value === view.status}">${t.label} <span class="tab-count">${t.n}</span></button>`).join('');
    page.querySelector('#wl-type').value = view.type;

    const items = state.watchlist
      .filter((w) => (view.status === 'all' || w.status === view.status) && (view.type === 'all' || getTitle(w.titleId).mediaType === view.type))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id);

    count.textContent = stats.total ? `Showing ${items.length} of ${stats.total} title${stats.total === 1 ? '' : 's'}` : '';

    if (!stats.total) {
      results.innerHTML = emptyState({
        iconName: 'list',
        title: 'Your watchlist is empty',
        text: 'Find something to watch and add it here.',
        actionHtml: '<a class="btn btn-primary" href="#/discover">Discover titles</a>',
      });
    } else if (!items.length) {
      const what = [view.status !== 'all' ? statusLabel(view.status).toLowerCase() : '', view.type !== 'all' ? typeLabel(view.type).toLowerCase() : ''].filter(Boolean).join(' ');
      results.innerHTML = emptyState({
        title: `No ${what || 'matching'} titles`,
        text: 'Nothing on your watchlist matches these filters.',
        actionHtml: '<button type="button" class="btn btn-secondary" data-clear-filters>Show everything</button>',
      });
    } else {
      results.innerHTML = `<ul class="wl-list">${items.map(rowHtml).join('')}</ul>`;
    }
  }

  page.addEventListener('click', async (event) => {
    const status = event.target.closest('[data-status]');
    if (status) { view.status = status.dataset.status; paint(); page.querySelector(`[data-status="${view.status}"]`)?.focus(); return; }

    if (event.target.closest('[data-clear-filters]')) { view.status = 'all'; view.type = 'all'; paint(); return; }

    const open = event.target.closest('[data-open-title]');
    if (open) { openTitleDetails(open.dataset.openTitle, paint); return; }

    const review = event.target.closest('[data-review-title]');
    if (review) { openReviewForm({ titleId: review.dataset.reviewTitle, onSaved: paint }); return; }

    const remove = event.target.closest('[data-remove-item]');
    if (remove) {
      const item = state.watchlist.find((w) => w.id === Number(remove.dataset.removeItem));
      const title = getTitle(item.titleId);
      const ok = await confirmDialog({
        title: 'Remove from watchlist?',
        message: `"${title.title}" will be removed from your watchlist. Your review, if you wrote one, is kept.`,
        confirmLabel: 'Remove',
      });
      if (ok) {
        try {
          await removeFromWatchlist(item.id);
          successToast(`Removed "${title.title}" from your watchlist`);
        } catch (error) {
          showError(error);
        }
        if (page.isConnected) paint();
      }
    }
  });

  page.addEventListener('change', async (event) => {
    if (event.target.id === 'wl-type') { view.type = event.target.value; paint(); return; }
    const select = event.target.closest('[data-status-select]');
    if (select) {
      const itemId = Number(select.dataset.statusSelect);
      select.disabled = true;
      try {
        const item = await setWatchStatus(itemId, select.value);
        successToast(`"${getTitle(item.titleId).title}" is now ${statusLabel(item.status).toLowerCase()}`);
      } catch (error) {
        showError(error);
      }
      if (!page.isConnected) return;
      paint();   // on an error this also puts the select back to the saved status
      page.querySelector(`#st-${itemId}`)?.focus();
    }
  });

  paint();
}
