import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { estimateInstallation } from '../dist/installation-price.js';
import { ENQUIRIES_ON } from '../dist/send-enquiry.js';
import { CHAMBERS } from '../src/chamber-equipment.js';

const chamberPages = Object.values(CHAMBERS).map(chamber => chamber.page);
const publicPages = ['index.html', 'solutions.html', 'process.html', 'estimate.html', ...chamberPages];
const pages = [...publicPages, 'login.html', 'account.html', 'admin.html'];
const read = file => readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8');

test('every local link, image, script and video on every page exists', () => {
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/(?:href|src|poster)="(\.\/[^"]*)"/g)) {
      const [path, hash] = target.split('#');
      const file = path === './' ? 'index.html' : path.slice(2);
      assert.ok(existsSync(new URL(`../dist/${file}`, import.meta.url)), `${page} points to missing ${target}`);
      if (hash) assert.ok(read(file).includes(`id="${hash}"`), `${page} points to missing section ${target}`);
    }
    for (const [, hash] of read(page).matchAll(/href="#([\w-]+)"/g)) {
      assert.ok(read(page).includes(`id="${hash}"`), `${page} points to missing section #${hash}`);
    }
  }
});

test('the homepage leaves solutions and the estimator to their own pages', () => {
  const home = read('index.html');
  assert.ok(!/solutions\.html#|id="chambers"|estimate-band/.test(home));
  assert.ok(home.includes('href="./solutions.html"') && home.includes('href="./estimate.html"'));
});

test('products in the homepage 3D room match the solutions page', () => {
  const solutions = read('solutions.html');
  const scene = readFileSync(new URL('../src/cold-burst.js', import.meta.url), 'utf8');
  const products = [...scene.matchAll(/\{ id: '([\w-]+)',.*? name: '(.*?)', temp: '(.*?)'/g)];
  assert.equal(products.length, 4);
  for (const [, id, name, range] of products) {
    const card = solutions.slice(solutions.indexOf(`id="${id}"`)).split('</a>')[0];
    assert.ok(card.includes(name), `${id}: name differs`);
    assert.ok(card.includes(`<i></i>${range}</span>`), `${id}: temperature differs`);
  }
});

test('the estimator offers 60, 80, 100 and 150 mm panels, each with a price', () => {
  const select = read('estimate.html').match(/<select name="panel">(.*?)<\/select>/s)[1];
  const options = [...select.matchAll(/<option value="(\d+)">(.*?)<\/option>/g)];
  assert.deepEqual(options.map(([, , label]) => label), ['60 mm', '80 mm', '100 mm', '150 mm']);
  for (const [, value, label] of options) {
    assert.equal(label, `${value} mm`);
    assert.ok(estimateInstallation([{ length: 30, breadth: 20, height: 10 }], Number(value)) > 0);
  }
});

const dialog = (page, id) => read(page).match(new RegExp(`<dialog id="${id}"[^>]*>.*?</dialog>`, 's'))[0];
const field = (html, name) => html.match(new RegExp(`<(?:input|textarea) name="${name}"[^>]*>`))[0];

test('the enquiry form is the same on every page and needs a phone number, not an email', () => {
  const form = dialog('index.html', 'enquiry');
  for (const page of pages) assert.equal(dialog(page, 'enquiry'), form, `${page} has a different enquiry form`);
  assert.match(field(form, 'phone'), / required/);
  assert.doesNotMatch(field(form, 'email'), / required/);
  assert.match(form, ENQUIRIES_ON ? /Send enquiry/ : /Download my storage brief/);
});

test('both forms accept ordinary phone numbers and refuse incomplete ones', () => {
  for (const form of [dialog('index.html', 'enquiry'), dialog('estimate.html', 'quotation')]) {
    const pattern = new RegExp(`^(?:${field(form, 'phone').match(/pattern="([^"]+)"/)[1]})$`, 'v');
    for (const good of ['9876543210', '98765 43210', '+91 98765 43210', '098765 43210']) assert.match(good, pattern);
    for (const bad of ['12345', '        ', '+ + + + +', 'call me maybe']) assert.doesNotMatch(bad, pattern);
  }
});

// The wording must match whether enquiry sending is on (see dist/send-enquiry.js).
test('both forms say who receives the details and carry the hidden spam check', () => {
  for (const form of [dialog('index.html', 'enquiry'), dialog('estimate.html', 'quotation')]) {
    if (ENQUIRIES_ON) {
      assert.match(form, /JK Enterprises will receive (?:these|your) details and may call you/);
      assert.doesNotMatch(form, /stay in your browser|does not send/);
    } else assert.doesNotMatch(form, /JK Enterprises will receive/);
    assert.match(field(form, 'trap'), /tabindex="-1"/);
  }
  if (!ENQUIRIES_ON) assert.match(dialog('index.html', 'enquiry'), /Your details stay in your browser; this form does not send an enquiry\./);
});

test('both forms ask for an optional email, and promise a copy only while sending is on', () => {
  for (const form of [dialog('index.html', 'enquiry'), dialog('estimate.html', 'quotation')]) {
    assert.match(field(form, 'email'), /type="email"/);
    assert.doesNotMatch(field(form, 'email'), / required/);
    if (ENQUIRIES_ON) assert.match(form, /If you add your email, we’ll send you a copy\./);
    else assert.doesNotMatch(form, /send you a copy/);
  }
});

test('the estimator offers a floor slab, off unless chosen', () => {
  const slab = read('estimate.html').match(/<fieldset id="slab-choice">(.*?)<\/fieldset>/s)?.[1] ?? '';
  assert.match(slab, /<legend>Floor slab<\/legend>/);
  assert.match(slab, /<input type="radio" name="slab" value="no" checked>No/);
  assert.match(slab, /<input type="radio" name="slab" value="yes">Yes/);
});

test('every public page has one Login link in its menu and loads no Firebase code', () => {
  for (const page of publicPages) {
    const nav = read(page).match(/<nav[\s\S]*?<\/nav>/)[0];
    assert.equal(nav.match(/href="\.\/login\.html"/g)?.length, 1, `${page} menu`);
    assert.ok(!/<script[^>]*firebase/i.test(read(page)), `${page} loads Firebase`);
  }
});

test('every page loads the account menu through app.js', () => {
  assert.match(read('app.js'), /import \{ showAccountLinks \} from '\.\/account-menu\.js';/);
  assert.ok(existsSync(new URL('../dist/account-menu.js', import.meta.url)), 'account-menu.js exists');
});

test('the Bills page has the same menu as the home page', () => {
  const nav = page => read(page).match(/<nav[\s\S]*?<\/nav>/)?.[0].replace(/ aria-current="page"/g, '');
  assert.equal(nav('admin.html'), nav('index.html'));
  assert.match(read('admin.html'), /<script type="module" src="\.\/app\.js"><\/script>/);
});

test('solution cards show the catalogue temperatures and link to their own pages', () => {
  const page = read('solutions.html');
  const temps = { mushroom: '15–18 °C', banana: '12–15 °C', 'ice-cream': '−18 to −25 °C', pea: '−18 to −20 °C', apple: '0–2 °C', potato: '2–4 °C',
    onion: '0–2 °C', dairy: '2–5 °C', 'meat-fish': '−20 to −25 °C', blast: 'Down to −40 °C', pharma: '5 to −15 °C', 'dry-fruit': '3–8 °C' };
  for (const [id, temp] of Object.entries(temps)) {
    const card = page.match(new RegExp(`<a class="service-card solution-card" id="${id}" href="\\./${CHAMBERS[id].page}"[\\s\\S]*?</a>`))?.[0] ?? '';
    assert.ok(card.includes(`<i></i>${temp}</span>`), `${id} temperature`);
    assert.ok(card.includes(`<span>${temp}</span>`), `${id} first spec`);
    assert.ok(card.includes('See equipment'), `${id} leads to its equipment`);
  }
  assert.ok(!page.includes('<dialog id="equipment"'), 'the old equipment pop-up is gone');
  assert.ok(!page.includes('equipment-panel.js') && !existsSync(new URL('../dist/equipment-panel.js', import.meta.url)), 'equipment-panel.js is gone');
});

test('chamber pages have the same menu as the home page', () => {
  const nav = page => read(page).match(/<nav aria-label="Main navigation"[\s\S]*?<\/nav>/)?.[0].replace(/ aria-current="page"/g, '');
  for (const page of chamberPages) assert.equal(nav(page), nav('index.html'), page);
});

test('no ENZO name or model code anywhere on the site', () => {
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'vendor' ? [] : walk(path);
    return /\.(html|js|css|json|svg|txt|md)$/.test(entry.name) && entry.name !== 'firebase.js' ? [path] : [];
  });
  for (const file of walk(fileURLToPath(new URL('../dist', import.meta.url)))) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!/enzo|pragya/i.test(text), `${file} names ENZO`);
    assert.ok(!/\b(PR[LDB]?-[A-Z]{2,4}|ENZ[RSH]|ENCP)\b/.test(text), `${file} has an ENZO model code`);
  }
});

test('the login, account, Bills and "page not found" pages stay out of search results', () => {
  for (const page of ['login.html', 'account.html', 'admin.html', '404.html']) assert.match(read(page), /<meta name="robots" content="noindex/, page);
});

const SITE = 'https://jkcoldstorage.com/';
const attribute = (html, pattern) => html.match(pattern)?.[1];

test('every public page has a link preview and canonical address that match its own title and description', () => {
  assert.ok(existsSync(new URL('../dist/images/share.jpg', import.meta.url)), 'the preview picture exists');
  const descriptions = new Set();
  for (const page of publicPages) {
    const html = read(page);
    const url = SITE + (page === 'index.html' ? '' : page);
    const description = attribute(html, /<meta name="description" content="([^"]*)">/);
    assert.equal(attribute(html, /<meta property="og:title" content="([^"]*)">/), attribute(html, /<title>([^<]*)<\/title>/), page);
    assert.equal(attribute(html, /<meta property="og:description" content="([^"]*)">/), description, page);
    assert.equal(attribute(html, /<meta property="og:url" content="([^"]*)">/), url, page);
    assert.equal(attribute(html, /<link rel="canonical" href="([^"]*)">/), url, page);
    assert.equal(attribute(html, /<meta property="og:image" content="([^"]*)">/), `${SITE}images/share.jpg`, page);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/, page);
    descriptions.add(description);
  }
  assert.equal(descriptions.size, publicPages.length, 'each page has its own description');
});

test('the sitemap lists every public page and nothing else, and robots.txt points to it', () => {
  const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, url]) => url).sort();
  assert.deepEqual(listed, publicPages.map(page => SITE + (page === 'index.html' ? '' : page)).sort());
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/jkcoldstorage\.com\/sitemap\.xml$/m);
});

test('the "page not found" page works at any address: no "./" links, and the usual menu and enquiry form', () => {
  const html = read('404.html');
  assert.doesNotMatch(html, /(?:href|src)="\.\//);
  assert.doesNotMatch(html, /property="og:|rel="canonical"/);
  assert.match(html, /<a class="button dark" href="\/">Back to the home page/);
  assert.equal(dialog('404.html', 'enquiry'), dialog('index.html', 'enquiry'));
  const menu = page => read(page).match(/<nav[\s\S]*?<\/nav>/)[0].replace(/ aria-current="page"/g, '');
  assert.equal(menu('404.html'), menu('index.html').replaceAll('href="./', 'href="/'));
});

test('the home page tells Google the business name, address and phone', () => {
  const data = JSON.parse(read('index.html').match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1]);
  assert.equal(data['@type'], 'LocalBusiness');
  assert.equal(data.url, SITE);
  assert.equal(data.telephone, '+91 95182 94533');
  assert.equal(data.address.addressLocality, 'Sonepat');
});
