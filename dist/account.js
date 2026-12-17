// A customer's quotations and order status. Only their own: firestore.rules decides.
import { start, onUser, signOutUser, userEmail, myQuotations, claimQuotation, isAdmin } from './firebase.js';
import { rememberRole, forgetRole, showAccountLinks } from './account-menu.js';
import { orderSteps, summary, restorePhotos } from './records.js';
import { normalizeCode } from './codes.js';
import { PRODUCTS, money } from './bill-maths.js';

const list = document.querySelector('#quotation-list');
const claimForm = document.querySelector('#claim-form');
const claimStatus = document.querySelector('#claim-status');
let email = '';
let quotations = [];

const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};
const day = record => (record.createdAt?.toDate?.() ?? new Date(record.snapshot?.madeAt ?? Date.now()))
  .toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// Product photos for admin quotations, as on the bill maker.
const photos = new Map();
function presetPhoto(preset) {
  const path = PRODUCTS.find(product => product.id === preset)?.image;
  if (!path) return Promise.resolve('');
  if (!photos.has(path)) {
    photos.set(path, fetch(path).then(response => response.blob())
      .then(blob => (blob.type.startsWith('image/') ? blob : new Blob([blob], { type: 'image/jpeg' })))
      .then(blob => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      })));
  }
  return photos.get(path);
}

// Rebuilt from the saved snapshot, never priced again. Re-downloads print no
// quotation code: the quotation is already in this account.
async function download(record, button) {
  button.disabled = true;
  try {
    const { snapshot } = record;
    if (snapshot.kind === 'estimate') {
      const { createQuotation } = await import('./quotation-pdf.js');
      const { name, doc } = createQuotation(snapshot.quote, snapshot.customer, new Date(snapshot.madeAt), snapshot.extras);
      doc.save(name);
    } else {
      const { createBill } = await import('./bills-pdf.js');
      const file = createBill(await restorePhotos(snapshot.bill, presetPhoto));
      file.doc.save(file.name);
    }
  } finally {
    button.disabled = false;
  }
}

function card(record) {
  const button = element('button', { className: 'button small download', type: 'button', textContent: 'Download PDF' });
  button.addEventListener('click', () => download(record, button));
  const source = record.source === 'estimate' ? 'From the website' : 'From JK Enterprises';
  const parts = [
    element('header', {}, element('div', {}, element('h2', { textContent: record.number || 'Quotation' }),
      element('p', { className: 'quote-meta', textContent: `${day(record)} · ${source}` })),
    element('strong', { className: 'quote-total', textContent: money(record.grandTotal) })),
    element('p', { className: 'quote-summary', textContent: summary(record) })
  ];
  if (record.status && record.status !== 'sent') {
    const steps = orderSteps(record.status).map(step => {
      const item = element('li', { textContent: step.label, className: step.done ? 'done' : '' });
      if (step.current) item.setAttribute('aria-current', 'step');
      return item;
    });
    parts.push(element('ol', { className: 'order-steps', ariaLabel: 'Order status' }, ...steps));
  }
  parts.push(button);
  return element('article', { className: 'quote-card' }, ...parts);
}

function render() {
  if (!quotations.length) {
    list.replaceChildren(element('p', { className: 'account-empty' },
      `No quotations yet for ${email}. Quotations appear here when you download one while logged in, when you add a quotation code, or when JK Enterprises sends you one. `,
      element('a', { href: './estimate.html', textContent: 'Make an estimate' })));
    return;
  }
  list.replaceChildren(...quotations.map(card));
}

async function load() {
  try {
    quotations = await myQuotations(email);
    render();
  } catch {
    list.replaceChildren(element('p', { className: 'account-status', textContent: 'Your quotations could not be loaded. Check your connection and refresh the page.' }));
  }
}

start();
const stop = onUser(user => {
  stop();
  if (!user) {
    sessionStorage.removeItem('jk-signed-in');
    forgetRole();
    location.replace('./login.html');
    return;
  }
  sessionStorage.setItem('jk-signed-in', '1');
  email = userEmail(user);
  document.querySelector('#account-email').textContent = `Logged in as ${email}`;
  load();
  // Keep the menu in step with the real login (staff also get "Bills").
  isAdmin(user).catch(() => false).then(admin => {
    rememberRole(admin ? 'admin' : 'customer');
    showAccountLinks();
  });
});

document.querySelector('#sign-out').addEventListener('click', async () => {
  await signOutUser();
  sessionStorage.removeItem('jk-signed-in');
  forgetRole();
  location.replace('./login.html');
});

claimForm.addEventListener('submit', async event => {
  event.preventDefault();
  const code = normalizeCode(claimForm.elements.code.value);
  claimStatus.textContent = '';
  const added = code ? await claimQuotation(code, email).catch(() => false) : false;
  if (!added) {
    claimStatus.textContent = 'No quotation found with that code';
    return;
  }
  claimForm.reset();
  claimStatus.textContent = 'Quotation added.';
  await load();
});
