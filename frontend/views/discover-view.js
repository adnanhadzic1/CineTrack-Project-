/**
 * Discover (M4): search + filters + poster grid over the titles stored in CineTrack (loaded with GET /titles).
 * The "Search TMDB" panel calls our backend, which calls TMDB (the browser never calls TMDB directly).
 * A TMDB result can be put on the watchlist: POST /external/titles/import copies it into CineTrack first.
 */
import { esc, mountPage, typeLabel } from '../js/utils/dom.js';
import { icon } from '../js/components/icons.js';
import { emptyState, loadingGrid } from '../js/components/feedback.js';
import { posterHtml, titleCardHtml, typeChip, ratingPill, statusBadge } from '../js/components/movie-card.js';
import { openTitleDetails } from '../js/components/title-modal.js';
import { successToast, showError } from '../js/components/toast.js';
import { renderTemplate, bindHtml } from '../js/services/template-service.js';
import {
  state, getTitle, getWatchItemByTitle, addToWatchlist, searchTmdb, importTmdbTitle,
} from '../js/state.js';

const SORTS = {
  newest: { label: 'Newest first', compare: (a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '') },
  oldest: { label: 'Oldest first', compare: (a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999') },
  title:  { label: 'Title A-Z', compare: (a, b) => a.title.localeCompare(b.title) },
};
const TYPES = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'TV shows' },
];

export function renderDiscoverView(container, route) {
  const page = mountPage(container);
  const view = { q: route.query.get('q') ?? '', type: 'all', genre: 'all', sort: 'newest' };

  const usedGenres = state.genres.filter((g) => state.titles.some((t) => t.genreIds.includes(g.id)));

  renderTemplate(page, 'discover'); // static layout lives in views/discover.html
  page.querySelector('#discover-q').value = view.q;
  bindHtml(page, {
    typeButtons: TYPES.map((t) => `<button type="button" data-type="${t.value}" aria-pressed="${t.value === view.type}">${t.label}</button>`).join(''),
    sortOptions: Object.entries(SORTS).map(([value, s]) => `<option value="${value}">${s.label}</option>`).join(''),
    genreChips: usedGenres.map((g) => `<button type="button" class="chip" data-genre="${g.id}" aria-pressed="false">${esc(g.name)}</button>`).join(''),
  });

  const results = page.querySelector('#discover-results');
  const count = page.querySelector('#discover-count');

  const matches = () => {
    const q = view.q.trim().toLowerCase();
    return state.titles
      .filter((t) => (view.type === 'all' || t.mediaType === view.type)
        && (view.genre === 'all' || t.genreIds.includes(Number(view.genre)))
        && (!q || t.title.toLowerCase().includes(q)))
      .sort(SORTS[view.sort].compare);
  };

  function syncControls() {
    page.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === view.type)));
    page.querySelectorAll('[data-genre]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.genre === String(view.genre))));
  }

  function paintResults() {
    syncControls();
    const list = matches();
    count.textContent = `${list.length} title${list.length === 1 ? '' : 's'} found${view.q.trim() ? ` for “${view.q.trim()}”` : ''}`;
    results.innerHTML = list.length
      ? `<div class="title-grid">${list.map((t) => titleCardHtml(t, getWatchItemByTitle(t.id))).join('')}</div>`
      : emptyState({
          iconName: 'search',
          title: 'No titles match your search',
          text: 'Try a different spelling, clear the filters, or search TMDB below.',
          actionHtml: '<button type="button" class="btn btn-secondary" data-clear-filters>Clear search and filters</button>',
        });
  }

  // ---- Search TMDB through the backend (M3), with "Add to watchlist" (M4) ----
  const tmdbResults = page.querySelector('#tmdb-results');
  let tmdbItems = [];

  /** Is this TMDB result already in CineTrack, and on my watchlist? */
  const localTitleOf = (item) => state.titles.find((t) => t.tmdbId === item.tmdbId && t.mediaType === item.mediaType);

  const tmdbCard = (item, index) => {
    const local = localTitleOf(item);
    const watchItem = local ? getWatchItemByTitle(local.id) : null;
    const action = watchItem
      ? `<div class="card-status">${statusBadge(watchItem.status)}</div>`
      : `<button type="button" class="btn btn-secondary btn-sm btn-block" data-tmdb-add="${index}">${icon('plus', 16)} Add to watchlist</button>`;
    return `
    <article class="title-card">
      <div class="title-card-poster">
        ${posterHtml({ title: item.title, posterUrl: item.posterUrl, hue: item.tmdbId % 360 })}
        <span class="title-card-tags">${typeChip(item.mediaType)}${ratingPill(item.rating ?? 0)}</span>
      </div>
      <div class="title-card-body">
        <h3 class="title-card-name">${esc(item.title)}</h3>
        <p class="title-card-meta">${item.releaseDate ? esc(item.releaseDate.slice(0, 4)) : 'Unknown year'} · ${typeLabel(item.mediaType)}</p>
        ${action}
      </div>
    </article>`;
  };

  const paintTmdb = () => {
    tmdbResults.innerHTML = tmdbItems.length
      ? `<div class="title-grid">${tmdbItems.map(tmdbCard).join('')}</div>`
      : emptyState({ iconName: 'search', title: 'Nothing found in TMDB', text: 'No movies or TV shows matched your search.' });
  };

  async function runTmdbSearch() {
    const query = view.q.trim();
    if (!query) {
      tmdbResults.innerHTML = emptyState({ iconName: 'search', title: 'Type a title first', text: 'Enter a movie or TV show name in the search box above.' });
      return;
    }
    tmdbResults.innerHTML = loadingGrid(4);
    try {
      const data = await searchTmdb(query);
      if (!page.isConnected) return;
      tmdbItems = data.results;
      paintTmdb();
    } catch (error) {
      if (!page.isConnected) return;
      tmdbResults.innerHTML = `<div role="alert">${emptyState({ iconName: 'alert', title: 'TMDB search failed', text: error.message })}</div>`;
      showError(error);
    }
  }

  async function addTmdbResult(button) {
    const item = tmdbItems[Number(button.dataset.tmdbAdd)];
    button.disabled = true;
    button.textContent = 'Adding…';
    try {
      const title = await importTmdbTitle(item.mediaType, item.tmdbId);
      if (!getWatchItemByTitle(title.id)) await addToWatchlist(title.id);
      successToast(`Added "${title.title}" to your watchlist`);
    } catch (error) {
      showError(error);
    }
    if (!page.isConnected) return;
    paintTmdb();
    paintResults();   // an imported title now also appears in the CineTrack grid above
  }

  // ---- events ----
  page.addEventListener('click', async (event) => {
    const type = event.target.closest('[data-type]');
    if (type) { view.type = type.dataset.type; paintResults(); return; }

    const genre = event.target.closest('[data-genre]');
    if (genre) { view.genre = genre.dataset.genre; paintResults(); return; }

    if (event.target.closest('[data-clear-filters]')) {
      Object.assign(view, { q: '', type: 'all', genre: 'all' });
      page.querySelector('#discover-q').value = '';
      paintResults();
      return;
    }

    if (event.target.closest('#tmdb-search')) { runTmdbSearch(); return; }

    const tmdbAdd = event.target.closest('[data-tmdb-add]');
    if (tmdbAdd) { addTmdbResult(tmdbAdd); return; }

    const open = event.target.closest('[data-open-title]');
    if (open) { openTitleDetails(open.dataset.openTitle, paintResults); return; }

    const add = event.target.closest('[data-add-title]');
    if (add) {
      const id = add.dataset.addTitle;
      add.disabled = true;
      try {
        await addToWatchlist(id);
        successToast(`Added "${getTitle(id).title}" to your watchlist`);
      } catch (error) {
        showError(error);
      }
      if (!page.isConnected) return;
      paintResults();
      page.querySelector(`[data-open-title="${id}"]`)?.focus();
    }
  });

  page.querySelector('#discover-search').addEventListener('submit', (event) => event.preventDefault());
  page.querySelector('#discover-q').addEventListener('input', (event) => { view.q = event.target.value; paintResults(); });
  page.querySelector('#discover-sort').addEventListener('change', (event) => { view.sort = event.target.value; paintResults(); });

  paintResults();
}
