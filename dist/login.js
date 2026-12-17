// Log in with Google. Admins go back to the website, where the menu now has
// "Bills"; everyone else goes to their account. login.html?signout signs out.
import { start, signIn, signInMessage, onUser, isAdmin, signOutUser } from './firebase.js';
import { rememberRole, forgetRole, showAccountLinks } from './account-menu.js';

const button = document.querySelector('#google-login');
const status = document.querySelector('#login-status');

async function goOn(user) {
  sessionStorage.setItem('jk-signed-in', '1');
  status.textContent = 'Opening your page…';
  const admin = await isAdmin(user).catch(() => false);
  rememberRole(admin ? 'admin' : 'customer');
  location.replace(admin ? './' : './account.html');
}

function signedOut() {
  sessionStorage.removeItem('jk-signed-in');
  forgetRole();
  showAccountLinks();
  button.disabled = false;
}

button.addEventListener('click', async () => {
  button.disabled = true;
  status.textContent = '';
  try {
    const user = await signIn();
    if (user) return goOn(user);
  } catch (error) {
    status.textContent = signInMessage(error);
  }
  button.disabled = false;
});

start();
if (new URLSearchParams(location.search).has('signout')) {
  // Sign out, then wait here for the next login.
  try { await signOutUser(); } catch {}
  history.replaceState(null, '', './login.html');
  signedOut();
  status.textContent = 'You are signed out.';
} else {
  // Already signed in: straight on. Otherwise the button is ready.
  const stop = onUser(user => {
    stop();
    if (user) goOn(user);
    else signedOut();
  });
}
