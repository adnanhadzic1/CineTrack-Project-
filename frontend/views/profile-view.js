/**
 * Profile (M4): the logged-in user's account from GET /auth/me.
 * Name and e-mail are saved with PUT /auth/me; a new password needs the current password (checked by the server).
 */
import { mountPage, formatDate, initials, isValidEmail } from '../js/utils/dom.js';
import { setFieldError } from '../js/utils/forms.js';
import { successToast, showError } from '../js/components/toast.js';
import { renderTemplate, bindText } from '../js/services/template-service.js';
import { state, watchlistStats, saveProfile, changePassword } from '../js/state.js';

export function renderProfileView(container) {
  const page = mountPage(container);

  function paint() {
    const { user } = state;
    const stats = watchlistStats();

    renderTemplate(page, 'profile'); // static layout lives in views/profile.html
    bindText(page, {
      initials: initials(user.name),
      name: user.name,
      email: user.email,
      role: user.role === 'admin' ? 'Administrator' : 'User',
      memberSince: formatDate(user.createdAt),
      watchlistCount: `${stats.total} title${stats.total === 1 ? '' : 's'}`,
      completedCount: stats.completed,
      reviewCount: stats.reviews,
    });

    // ---- name and e-mail ----
    const form = page.querySelector('#profile-form');
    const name = form.querySelector('#pf-name');
    const email = form.querySelector('#pf-email');
    name.value = user.name;
    email.value = user.email;

    const checkName = () => setFieldError(name, !name.value.trim() ? 'Please enter your name.' : name.value.trim().length < 2 ? 'Your name needs at least 2 characters.' : '');
    const checkEmail = () => setFieldError(email, !email.value.trim() ? 'Please enter your email.' : !isValidEmail(email.value.trim()) ? 'Please enter a valid email address, like name@example.com.' : '');
    name.addEventListener('blur', checkName);
    email.addEventListener('blur', checkEmail);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const results = [checkName(), checkEmail()];
      if (results.includes(false)) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        await saveProfile({ name: name.value.trim(), email: email.value.trim() });
        successToast('Profile saved');
        paint();
      } catch (error) {
        showError(error);   // e.g. 409 "This e-mail address is already registered"
        submit.disabled = false;
      }
    });
    form.querySelector('#pf-reset').addEventListener('click', () => paint());

    // ---- password ----
    const passwordForm = page.querySelector('#password-form');
    const current = passwordForm.querySelector('#pw-current');
    const next = passwordForm.querySelector('#pw-new');
    passwordForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const okCurrent = setFieldError(current, current.value ? '' : 'Please enter your current password.');
      const okNew = setFieldError(next, next.value.length < 8 ? 'Your new password needs at least 8 characters.'
        : (!/[A-Za-z]/.test(next.value) || !/\d/.test(next.value)) ? 'Your new password needs at least one letter and one number.' : '');
      if (!okCurrent || !okNew) { passwordForm.querySelector('[aria-invalid="true"]')?.focus(); return; }
      try {
        await changePassword(current.value, next.value);
        successToast('Your password was changed');
      } catch (error) {
        if (error.fieldErrors?.currentPassword) setFieldError(current, 'This is not your current password.');
        else showError(error);
      } finally {
        current.value = '';
        next.value = '';
      }
    });
  }

  paint();
}
