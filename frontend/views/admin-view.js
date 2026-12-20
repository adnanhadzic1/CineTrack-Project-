/**
 * Admin panel (M4): create, read, update and delete for every entity, with real data from the REST API.
 *   Users       GET/POST/PUT/DELETE /users
 *   Titles      GET/POST/PUT/DELETE /titles   (genres of a title: "genreIds" in the same request)
 *   Genres      GET/POST/PUT/DELETE /genres
 *   Watchlists  GET/POST/PUT/DELETE /watchlist-items   (all users' items)
 *   Reviews     GET/POST/PUT/DELETE /reviews           (moderation)
 *
 * Only administrators see this page (the Admin link is hidden for others and #/admin shows a 403 page),
 * but the real protection is on the server: every admin request is checked by AuthMiddleware + RoleMiddleware('admin').
 */
import { esc, mountPage, formatDate, typeLabel } from '../js/utils/dom.js';
import { fieldHtml, setFieldError } from '../js/utils/forms.js';
import { icon } from '../js/components/icons.js';
import { emptyState, errorState } from '../js/components/feedback.js';
import { renderTemplate, bindText, bindHtml } from '../js/services/template-service.js';
import { starsHtml, statusBadge } from '../js/components/movie-card.js';
import { openModal, confirmDialog } from '../js/components/modal.js';
import { successToast, showError } from '../js/components/toast.js';
import { apiRequest } from '../js/services/api-service.js';
import {
  STATUSES, state, isAdmin, getTitle, genreNamesOf, releaseYear, reloadCatalogue, reloadOwnData,
} from '../js/state.js';

const TABS = [
  { id: 'users', label: 'Users' },
  { id: 'titles', label: 'Titles' },
  { id: 'genres', label: 'Genres' },
  { id: 'watchlist', label: 'Watchlists' },
  { id: 'reviews', label: 'Reviews' },
];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function actionButton({ label, attr, value, iconName, danger = false, disabled = false, hint = '' }) {
  return `<button type="button" class="btn btn-ghost btn-sm ${danger ? 'btn-danger-text' : ''}" data-${attr}="${value}" ${disabled ? `disabled title="${esc(hint)}"` : ''}>${icon(iconName, 15)} ${esc(label)}</button>`;
}

const options = (list, selected) => list.map(([value, label]) => `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`).join('');

export function renderAdminView(container) {
  const page = mountPage(container);

  // The Admin link is hidden for normal users, but someone can still type #/admin. They get the 403 page;
  // even if they changed this check in the browser, the API would answer every admin request with 403.
  if (!isAdmin()) {
    renderTemplate(page, 'admin-forbidden'); // layout lives in views/admin-forbidden.html
    bindHtml(page, {
      forbidden: emptyState({
        iconName: 'lock',
        title: '403 · Administrators only',
        text: 'You do not have permission to view this page.',
        actionHtml: '<a class="btn btn-primary" href="#/dashboard">Back to the dashboard</a>',
      }),
    });
    return;
  }

  const view = { tab: 'users', filter: '' };
  const data = { users: [], watchlist: [], reviews: [] };   // titles and genres come from state (shared with all pages)
  const userName = (id) => data.users.find((u) => u.id === id)?.name ?? `User #${id}`;
  const titleName = (id) => getTitle(id)?.title ?? `Title #${id}`;

  // ---------- loading the admin data ----------
  async function load() {
    page.innerHTML = '<h1 class="page-title">Admin panel</h1><div class="state" role="status"><h3>Loading the admin data…</h3></div>';
    try {
      const [users, watchlist, reviews] = await Promise.all([apiRequest('/users'), apiRequest('/watchlist-items'), apiRequest('/reviews')]);
      Object.assign(data, { users, watchlist, reviews });
      if (page.isConnected) paintAll();
    } catch (error) {
      if (!page.isConnected) return;
      page.innerHTML = `<h1 class="page-title">Admin panel</h1>${errorState({ title: 'The admin data could not be loaded', text: error.message })}`;
      page.querySelector('[data-retry]').addEventListener('click', load);
      showError(error);
    }
  }

  /** Runs one admin request, shows the result and reloads what changed. Returns true on success. */
  async function run(request, message, { catalogue = false } = {}) {
    try {
      await request();
      successToast(message);
      const [users, watchlist, reviews] = await Promise.all([apiRequest('/users'), apiRequest('/watchlist-items'), apiRequest('/reviews')]);
      Object.assign(data, { users, watchlist, reviews });
      if (catalogue) await reloadCatalogue();
      await reloadOwnData();   // the admin's own watchlist/reviews may have changed too
      if (page.isConnected) paintAll();
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }

  // True when the text contains what was typed in the filter box (or when the box is empty).
  const matches = (text) => !view.filter.trim() || text.toLowerCase().includes(view.filter.trim().toLowerCase());

  function table(headings, rows, emptyText) {
    if (!rows.length) return emptyState({ iconName: 'search', title: 'Nothing to show', text: emptyText });
    return `<div class="table-wrap"><table class="data-table">
      <thead><tr>${headings.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody></table></div>`;
  }

  // ---------- table builders (one per entity) ----------
  const tables = {
    users: () => table(['Name', 'Email', 'Role', 'Status', 'Joined', 'Actions'], data.users.filter((u) => matches(`${u.name} ${u.email} ${u.role}`)).map((u) => {
      const self = u.id === state.user.id;
      const hint = 'You cannot delete or lock your own account.';
      return `<tr>
        <td data-label="Name">${esc(u.name)}${self ? ' <span class="muted">(you)</span>' : ''}</td>
        <td data-label="Email">${esc(u.email)}</td>
        <td data-label="Role"><span class="badge badge-role-${esc(u.role)}">${u.role === 'admin' ? 'Admin' : 'User'}</span></td>
        <td data-label="Status"><span class="badge ${u.isActive ? 'badge-completed' : 'badge-muted'}">${u.isActive ? 'Active' : 'Inactive'}</span></td>
        <td data-label="Joined">${formatDate(u.createdAt)}</td>
        <td data-label="Actions" class="row-actions">
          ${actionButton({ label: 'Edit', attr: 'user-edit', value: u.id, iconName: 'edit' })}
          ${actionButton({ label: u.isActive ? 'Deactivate' : 'Activate', attr: 'user-active', value: u.id, iconName: 'lock', disabled: self, hint })}
          ${actionButton({ label: 'Delete', attr: 'user-delete', value: u.id, iconName: 'trash', danger: true, disabled: self, hint })}
        </td></tr>`;
    }), 'No users match your filter.'),

    titles: () => table(['Title', 'Type', 'Release date', 'Genres', 'Source', 'Actions'], [...state.titles].sort((a, b) => a.title.localeCompare(b.title))
      .filter((t) => matches(`${t.title} ${t.mediaType} ${genreNamesOf(t).join(' ')}`)).map((t) => `<tr>
        <td data-label="Title">${esc(t.title)}</td>
        <td data-label="Type">${typeLabel(t.mediaType)}</td>
        <td data-label="Release date">${t.releaseDate ? formatDate(t.releaseDate) : '<span class="muted">unknown</span>'}</td>
        <td data-label="Genres">${esc(genreNamesOf(t).join(', ')) || '<span class="muted">none</span>'}</td>
        <td data-label="Source">${t.tmdbId ? `TMDB #${t.tmdbId}` : 'Added by hand'}</td>
        <td data-label="Actions" class="row-actions">
          ${actionButton({ label: 'Edit', attr: 'title-edit', value: t.id, iconName: 'edit' })}
          ${actionButton({ label: 'Delete', attr: 'title-delete', value: t.id, iconName: 'trash', danger: true })}
        </td></tr>`), 'No titles match your filter.'),

    genres: () => table(['Genre', 'Titles using it', 'Actions'], state.genres.filter((g) => matches(g.name)).map((g) => `<tr>
        <td data-label="Genre">${esc(g.name)}</td>
        <td data-label="Titles using it">${state.titles.filter((t) => t.genreIds.includes(g.id)).length}</td>
        <td data-label="Actions" class="row-actions">
          ${actionButton({ label: 'Rename', attr: 'genre-edit', value: g.id, iconName: 'edit' })}
          ${actionButton({ label: 'Delete', attr: 'genre-delete', value: g.id, iconName: 'trash', danger: true })}
        </td></tr>`), 'No genres match your filter.'),

    watchlist: () => table(['User', 'Title', 'Status', 'Progress', 'Updated', 'Actions'], data.watchlist
      .filter((w) => matches(`${userName(w.userId)} ${titleName(w.titleId)} ${w.status}`)).map((w) => `<tr>
        <td data-label="User">${esc(userName(w.userId))}</td>
        <td data-label="Title">${esc(titleName(w.titleId))}</td>
        <td data-label="Status">${statusBadge(w.status)}</td>
        <td data-label="Progress">${w.progressPct}%${w.progressNote ? ` <span class="muted">${esc(w.progressNote)}</span>` : ''}</td>
        <td data-label="Updated">${formatDate(w.updatedAt)}</td>
        <td data-label="Actions" class="row-actions">
          ${actionButton({ label: 'Edit', attr: 'item-edit', value: w.id, iconName: 'edit' })}
          ${actionButton({ label: 'Delete', attr: 'item-delete', value: w.id, iconName: 'trash', danger: true })}
        </td></tr>`), 'No watchlist entries match your filter.'),

    reviews: () => table(['User', 'Title', 'Rating', 'Review', 'Date', 'Actions'], [...data.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((r) => matches(`${userName(r.userId)} ${titleName(r.titleId)} ${r.body}`)).map((r) => `<tr>
        <td data-label="User">${esc(userName(r.userId))}</td>
        <td data-label="Title">${esc(titleName(r.titleId))}</td>
        <td data-label="Rating">${starsHtml(r.rating)}</td>
        <td data-label="Review" class="cell-text">${esc(r.body.length > 90 ? `${r.body.slice(0, 90)}…` : r.body)}</td>
        <td data-label="Date">${formatDate(r.createdAt)}</td>
        <td data-label="Actions" class="row-actions">
          ${actionButton({ label: 'Edit', attr: 'review-edit', value: r.id, iconName: 'edit' })}
          ${actionButton({ label: 'Delete', attr: 'review-delete', value: r.id, iconName: 'trash', danger: true })}
        </td></tr>`), 'No reviews match your filter.'),
  };

  const ADD_BUTTONS = {
    users: ['user-add', 'Add user'], titles: ['title-add', 'Add title'], genres: ['genre-add', 'Add genre'],
    watchlist: ['item-add', 'Add watchlist entry'], reviews: ['review-add', 'Add review'],
  };

  // ---------- page shell ----------
  function paintAll() {
    const tab = TABS.find((t) => t.id === view.tab);
    const counts = { users: data.users.length, titles: state.titles.length, genres: state.genres.length, watchlist: data.watchlist.length, reviews: data.reviews.length };
    const [addAttr, addLabel] = ADD_BUTTONS[view.tab];

    renderTemplate(page, 'admin'); // static layout lives in views/admin.html
    bindText(page, { filterLabel: `Filter ${tab.label.toLowerCase()}` });
    bindHtml(page, {
      tiles: TABS.map((t) => `<div class="admin-tile"><span class="admin-tile-value">${counts[t.id]}</span><span class="admin-tile-label">${t.label}</span></div>`).join(''),
      tabs: TABS.map((t) => `<button type="button" data-tab="${t.id}" aria-pressed="${t.id === view.tab}">${t.label}</button>`).join(''),
      toolbarButtons: `<button type="button" class="btn btn-primary" data-${addAttr}>${icon('plus', 18)} ${addLabel}</button>`,
    });
    page.querySelector('#admin-filter').value = view.filter;
    paintTable();
  }

  function paintTable() {
    page.querySelector('#admin-table').innerHTML = tables[view.tab]();
  }

  /** A modal with a form. onSubmit(form) returns true when the request worked (then the modal closes). */
  function openForm({ title, size = 'md', fieldsHtml, submitLabel, onSubmit }) {
    openModal({
      title,
      size,
      bodyHtml: `<form id="admin-form" novalidate>${fieldsHtml}
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${esc(submitLabel)}</button>
        </div></form>`,
      onMount: (dialog, close) => {
        const form = dialog.querySelector('#admin-form');
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', () => close());
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const submit = form.querySelector('button[type="submit"]');
          submit.disabled = true;
          if (await onSubmit(form)) close(); else submit.disabled = false;
        });
      },
    });
  }

  const selectField = (id, label, optionsHtml) => `<div class="field"><label for="${id}">${esc(label)}</label><select id="${id}" aria-describedby="${id}-error" aria-invalid="false">${optionsHtml}</select><p class="field-error" id="${id}-error" hidden></p></div>`;
  const userOptions = (selected) => options(data.users.map((u) => [u.id, `${u.name} (${u.email})`]), selected);
  const titleOptions = (selected) => options([...state.titles].sort((a, b) => a.title.localeCompare(b.title)).map((t) => [t.id, `${t.title} (${releaseYear(t)})`]), selected);

  // ---------- forms (one per entity) ----------
  function openUserForm(id) {
    const existing = id ? data.users.find((u) => u.id === Number(id)) : null;
    const self = existing?.id === state.user.id;
    openForm({
      title: existing ? 'Edit user' : 'Add user',
      submitLabel: existing ? 'Save changes' : 'Add user',
      fieldsHtml: `
        ${fieldHtml({ id: 'uf-name', label: 'Name', value: existing?.name ?? '', maxlength: 60 })}
        ${fieldHtml({ id: 'uf-email', label: 'Email', type: 'email', value: existing?.email ?? '' })}
        ${fieldHtml({ id: 'uf-password', label: existing ? 'New password (leave empty to keep it)' : 'Password', type: 'password', autocomplete: 'new-password', hint: 'At least 8 characters, with a letter and a number.' })}
        ${selectField('uf-role', 'Role', options([['user', 'User'], ['admin', 'Admin']], existing?.role ?? 'user'))}
        <label class="field"><input type="checkbox" id="uf-active" ${existing?.isActive === false ? '' : 'checked'} ${self ? 'disabled' : ''}> Active (can log in)</label>
        ${self ? '<p class="form-note">You cannot change your own role or deactivate yourself.</p>' : ''}`,
      onSubmit: async (form) => {
        const name = form.querySelector('#uf-name');
        const email = form.querySelector('#uf-email');
        const password = form.querySelector('#uf-password');
        const ok = [
          setFieldError(name, name.value.trim() ? '' : 'Please enter a name.'),
          setFieldError(email, email.value.trim() ? '' : 'Please enter an email.'),
          setFieldError(password, !existing && !password.value ? 'Please choose a password.' : ''),
        ];
        if (ok.includes(false)) return false;
        const body = { name: name.value.trim(), email: email.value.trim() };
        if (password.value) body.password = password.value;
        if (!self) Object.assign(body, { role: form.querySelector('#uf-role').value, isActive: form.querySelector('#uf-active').checked });
        return run(() => apiRequest(existing ? `/users/${existing.id}` : '/users', { method: existing ? 'PUT' : 'POST', body }),
          existing ? `Saved ${body.name}` : `Added ${body.name}`);
      },
    });
    if (self) document.getElementById('uf-role').disabled = true;   // the server refuses it too (409)
  }

  function openTitleForm(id) {
    const existing = id ? getTitle(id) : null;
    openForm({
      title: existing ? 'Edit title' : 'Add title',
      size: 'lg',
      submitLabel: existing ? 'Save changes' : 'Add title',
      fieldsHtml: `
        ${fieldHtml({ id: 'tf-title', label: 'Title', value: existing?.title ?? '', maxlength: 200 })}
        ${selectField('tf-type', 'Type', options([['movie', 'Movie'], ['tv', 'TV show']], existing?.mediaType ?? 'movie'))}
        ${fieldHtml({ id: 'tf-date', label: 'Release date (optional)', type: 'date', value: existing?.releaseDate ?? '' })}
        ${fieldHtml({ id: 'tf-tmdb', label: 'TMDB id (optional)', type: 'number', value: existing?.tmdbId ?? '', hint: 'Links the title to TMDB, so its description and poster can be shown.' })}
        <fieldset class="field"><legend>Genres</legend><div class="chip-row">
          ${state.genres.map((g) => `<label class="chip"><input type="checkbox" name="tf-genre" value="${g.id}" ${existing?.genreIds.includes(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('')}
        </div></fieldset>`,
      onSubmit: async (form) => {
        const name = form.querySelector('#tf-title');
        if (!setFieldError(name, name.value.trim() ? '' : 'Please enter a title.')) return false;
        const tmdb = form.querySelector('#tf-tmdb').value;
        const body = {
          title: name.value.trim(),
          mediaType: form.querySelector('#tf-type').value,
          releaseDate: form.querySelector('#tf-date').value || null,
          tmdbId: tmdb ? Number(tmdb) : null,
          genreIds: [...form.querySelectorAll('input[name="tf-genre"]:checked')].map((box) => Number(box.value)),
        };
        return run(() => apiRequest(existing ? `/titles/${existing.id}` : '/titles', { method: existing ? 'PUT' : 'POST', body }),
          existing ? `Saved "${body.title}"` : `Added "${body.title}"`, { catalogue: true });
      },
    });
  }

  function openGenreForm(id) {
    const existing = id ? state.genres.find((g) => g.id === Number(id)) : null;
    openForm({
      title: existing ? 'Rename genre' : 'Add genre',
      size: 'sm',
      submitLabel: existing ? 'Save' : 'Add genre',
      fieldsHtml: fieldHtml({ id: 'gf-name', label: 'Genre name', value: existing?.name ?? '', maxlength: 40 }),
      onSubmit: async (form) => {
        const name = form.querySelector('#gf-name');
        if (!setFieldError(name, name.value.trim() ? '' : 'Please enter a genre name.')) return false;
        return run(() => apiRequest(existing ? `/genres/${existing.id}` : '/genres', { method: existing ? 'PUT' : 'POST', body: { name: name.value.trim() } }),
          existing ? 'Genre renamed' : 'Genre added', { catalogue: true });
      },
    });
  }

  function openItemForm(id) {
    const existing = id ? data.watchlist.find((w) => w.id === Number(id)) : null;
    openForm({
      title: existing ? `Edit watchlist entry of ${userName(existing.userId)}` : 'Add watchlist entry',
      submitLabel: existing ? 'Save changes' : 'Add entry',
      fieldsHtml: `
        ${existing ? `<p class="form-title"><strong>${esc(titleName(existing.titleId))}</strong></p>` : `${selectField('if-user', 'User', userOptions())}${selectField('if-title', 'Title', titleOptions())}`}
        ${selectField('if-status', 'Status', options(STATUSES.map((s) => [s.value, s.label]), existing?.status ?? 'planned'))}
        ${fieldHtml({ id: 'if-progress', label: 'Progress in % (0-100)', type: 'number', value: existing?.progressPct ?? 0 })}
        ${fieldHtml({ id: 'if-note', label: 'Progress note (optional)', value: existing?.progressNote ?? '', maxlength: 100, placeholder: 'Season 1 · Episode 4' })}`,
      onSubmit: async (form) => {
        const body = {
          status: form.querySelector('#if-status').value,
          progressPct: Number(form.querySelector('#if-progress').value || 0),
          progressNote: form.querySelector('#if-note').value.trim() || null,
        };
        if (!existing) Object.assign(body, { userId: Number(form.querySelector('#if-user').value), titleId: Number(form.querySelector('#if-title').value) });
        return run(() => apiRequest(existing ? `/watchlist-items/${existing.id}` : '/watchlist-items', { method: existing ? 'PUT' : 'POST', body }),
          existing ? 'Watchlist entry saved' : 'Watchlist entry added');
      },
    });
  }

  function openAdminReviewForm(id) {
    const existing = id ? data.reviews.find((r) => r.id === Number(id)) : null;
    openForm({
      title: existing ? `Edit review by ${userName(existing.userId)}` : 'Add review',
      submitLabel: existing ? 'Save changes' : 'Add review',
      fieldsHtml: `
        ${existing ? `<p class="form-title"><strong>${esc(titleName(existing.titleId))}</strong></p>` : `${selectField('rf-user', 'User', userOptions())}${selectField('rf-title-admin', 'Title', titleOptions())}`}
        ${selectField('rf-rating-admin', 'Rating', options([5, 4, 3, 2, 1].map((n) => [n, `${n} out of 5`]), existing?.rating ?? 5))}
        <div class="field"><label for="rf-body">Review</label><textarea id="rf-body" rows="5" maxlength="5000" aria-describedby="rf-body-error" aria-invalid="false">${esc(existing?.body ?? '')}</textarea><p class="field-error" id="rf-body-error" hidden></p></div>`,
      onSubmit: async (form) => {
        const text = form.querySelector('#rf-body');
        if (!setFieldError(text, text.value.trim() ? '' : 'Please write the review text.')) return false;
        const body = { rating: Number(form.querySelector('#rf-rating-admin').value), body: text.value.trim() };
        if (!existing) Object.assign(body, { userId: Number(form.querySelector('#rf-user').value), titleId: Number(form.querySelector('#rf-title-admin').value) });
        return run(() => apiRequest(existing ? `/reviews/${existing.id}` : '/reviews', { method: existing ? 'PUT' : 'POST', body }),
          existing ? 'Review saved' : 'Review added');
      },
    });
  }

  // ---------- events ----------
  page.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { view.tab = tab.dataset.tab; view.filter = ''; paintAll(); page.querySelector(`[data-tab="${view.tab}"]`)?.focus(); return; }

    // For a click on <button data-user-delete="4">, hit('user-delete') returns "4".
    // It returns undefined when the click was not on a button with that attribute.
    const hit = (attr) => event.target.closest(`[data-${attr}]`)?.getAttribute(`data-${attr}`);

    if (hit('user-add') !== undefined) { openUserForm(); return; }
    if (hit('title-add') !== undefined) { openTitleForm(); return; }
    if (hit('genre-add') !== undefined) { openGenreForm(); return; }
    if (hit('item-add') !== undefined) { openItemForm(); return; }
    if (hit('review-add') !== undefined) { openAdminReviewForm(); return; }

    if (hit('user-edit')) { openUserForm(hit('user-edit')); return; }
    if (hit('title-edit')) { openTitleForm(hit('title-edit')); return; }
    if (hit('genre-edit')) { openGenreForm(hit('genre-edit')); return; }
    if (hit('item-edit')) { openItemForm(hit('item-edit')); return; }
    if (hit('review-edit')) { openAdminReviewForm(hit('review-edit')); return; }

    const activeId = hit('user-active');
    if (activeId) {
      const user = data.users.find((u) => u.id === Number(activeId));
      await run(() => apiRequest(`/users/${user.id}`, { method: 'PUT', body: { isActive: !user.isActive } }),
        `${user.name} is now ${user.isActive ? 'inactive' : 'active'}`);
      return;
    }

    const userDelete = hit('user-delete');
    if (userDelete) {
      const user = data.users.find((u) => u.id === Number(userDelete));
      const theirReviews = data.reviews.filter((r) => r.userId === user.id).length;
      const theirItems = data.watchlist.filter((w) => w.userId === user.id).length;
      if (await confirmDialog({ title: 'Delete user?', message: `${user.name} will be deleted together with ${plural(theirReviews, 'review')} and ${plural(theirItems, 'watchlist entry')}. This cannot be undone.`, confirmLabel: 'Delete user' })) {
        await run(() => apiRequest(`/users/${user.id}`, { method: 'DELETE' }), `Deleted ${user.name}`);
      }
      return;
    }

    const titleDelete = hit('title-delete');
    if (titleDelete) {
      const title = getTitle(titleDelete);
      const lists = data.watchlist.filter((w) => w.titleId === title.id).length;
      const reviews = data.reviews.filter((r) => r.titleId === title.id).length;
      if (await confirmDialog({ title: 'Delete title?', message: `"${title.title}" will be deleted. This also removes ${plural(lists, 'watchlist entry')} and ${plural(reviews, 'review')} that refer to it.`, confirmLabel: 'Delete title' })) {
        await run(() => apiRequest(`/titles/${title.id}`, { method: 'DELETE' }), `Deleted "${title.title}"`, { catalogue: true });
      }
      return;
    }

    const genreDelete = hit('genre-delete');
    if (genreDelete) {
      const genre = state.genres.find((g) => g.id === Number(genreDelete));
      const used = state.titles.filter((t) => t.genreIds.includes(genre.id)).length;
      if (await confirmDialog({ title: 'Delete genre?', message: `"${genre.name}" will be deleted and removed from ${plural(used, 'title')}. The titles themselves stay.`, confirmLabel: 'Delete genre' })) {
        await run(() => apiRequest(`/genres/${genre.id}`, { method: 'DELETE' }), `Deleted genre "${genre.name}"`, { catalogue: true });
      }
      return;
    }

    const itemDelete = hit('item-delete');
    if (itemDelete) {
      const item = data.watchlist.find((w) => w.id === Number(itemDelete));
      if (await confirmDialog({ title: 'Delete watchlist entry?', message: `"${titleName(item.titleId)}" will be removed from the watchlist of ${userName(item.userId)}.`, confirmLabel: 'Delete entry' })) {
        await run(() => apiRequest(`/watchlist-items/${item.id}`, { method: 'DELETE' }), 'Watchlist entry deleted');
      }
      return;
    }

    const reviewDelete = hit('review-delete');
    if (reviewDelete) {
      if (await confirmDialog({ title: 'Delete review?', message: 'Removing a review is a moderation action and cannot be undone.', confirmLabel: 'Delete review' })) {
        await run(() => apiRequest(`/reviews/${Number(reviewDelete)}`, { method: 'DELETE' }), 'Review deleted');
      }
    }
  });

  page.addEventListener('input', (event) => {
    if (event.target.id === 'admin-filter') { view.filter = event.target.value; paintTable(); }
  });

  load();
}
