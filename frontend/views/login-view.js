/**
 * Login screen (M4): POST /auth/login. On success the JWT is stored (api-service.js), the user's data is loaded
 * from the API and the dashboard opens. A wrong e-mail or password (401) or a deactivated account (403) is shown
 * in the form. The typed password is never kept.
 */
import { authLayout } from '../js/components/auth-layout.js';
import { setFieldError, wirePasswordToggles } from '../js/utils/forms.js';
import { isValidEmail } from '../js/utils/dom.js';
import { navigate } from '../js/router.js';
import { showToast } from '../js/components/toast.js';
import { getTemplate } from '../js/services/template-service.js';
import { login, logout } from '../js/services/api-service.js';
import { loadAppData, state } from '../js/state.js';

export function renderLoginView(container) {
  container.innerHTML = authLayout(getTemplate('login')); // markup lives in views/login.html

  const form = container.querySelector('#login-form');
  const email = form.querySelector('#login-email');
  const password = form.querySelector('#login-password');
  wirePasswordToggles(form);

  // Each check shows or clears the error under its field and returns true when the field is valid.
  const checkEmail = () => {
    const value = email.value.trim();
    let message = '';
    if (!value) {
      message = 'Please enter your email.';
    } else if (!isValidEmail(value)) {
      message = 'Please enter a valid email address, like name@example.com.';
    }
    return setFieldError(email, message);
  };
  const checkPassword = () => setFieldError(password, password.value ? '' : 'Please enter your password.');
  email.addEventListener('blur', checkEmail);
  password.addEventListener('blur', checkPassword);

  const submit = form.querySelector('button[type="submit"]');
  const formError = container.querySelector('#login-error');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    formError.hidden = true;
    const emailOk = checkEmail();
    const passwordOk = checkPassword();
    if (!emailOk) { email.focus(); return; }
    if (!passwordOk) { password.focus(); return; }

    submit.disabled = true;
    submit.textContent = 'Logging in…';
    try {
      await login(email.value.trim(), password.value);
      await loadAppData();
      showToast(`Welcome back, ${state.user.name}!`, 'success');
      navigate('/dashboard');
    } catch (error) {
      logout();   // if login worked but loading failed, do not keep a half-finished session
      formError.textContent = error.message;   // "Wrong e-mail or password", "This account has been deactivated ..."
      formError.hidden = false;
      submit.disabled = false;
      submit.textContent = 'Log in';
      password.focus();
    } finally {
      password.value = ''; // never keep the typed password around
    }
  });
}
