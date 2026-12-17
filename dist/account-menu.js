// What the menu shows for whoever is logged in on this browser: Login, My account,
// or Bills and Sign out for JK staff. The login, account, bills and estimate pages
// write the note once Firebase tells them; every page reads it, so the public pages
// need no Firebase code. The note only picks links: the bills page and the database
// check the real login.
const KEY = 'jk-role';

export function rememberRole(role) {
  try { localStorage.setItem(KEY, role); } catch {}
}
export function forgetRole() {
  try { localStorage.removeItem(KEY); } catch {}
}
export function savedRole() {
  try {
    const role = localStorage.getItem(KEY);
    return role === 'admin' || role === 'customer' ? role : null;
  } catch {
    return null;
  }
}

const LINKS = {
  admin: [['./admin.html', 'Bills'], ['./login.html?signout', 'Sign out']],
  customer: [['./account.html', 'My account']],
  none: [['./login.html', 'Login']]
};
const isAccountLink = href => href.startsWith('./login.html') || href === './account.html' || href === './admin.html';

export function showAccountLinks() {
  const nav = document.querySelector('#navigation');
  if (!nav) return;
  const here = `./${location.pathname.split('/').pop() || 'index.html'}`;
  nav.querySelectorAll('a').forEach(link => { if (isAccountLink(link.getAttribute('href') ?? '')) link.remove(); });
  for (const [href, text] of LINKS[savedRole() ?? 'none']) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = text;
    if (href === here) link.setAttribute('aria-current', 'page');
    nav.append(link);
  }
}
