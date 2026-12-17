import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { renderSite } from '../src/solution-pages.js';
import { CHAMBERS, EQUIPMENT, whyFor } from '../src/chamber-equipment.js';
import { CREDITS } from '../src/photo-credits.js';

const read = file => readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8');
const esc = text => text.replaceAll('&', '&amp;');

test('dist matches the data (run npm run build:solutions)', () => {
  const site = renderSite(read('solutions.html'));
  assert.deepEqual([...site.keys()].sort(), ['solutions.html', '404.html', 'sitemap.xml', ...Object.values(CHAMBERS).map(chamber => chamber.page)].sort());
  for (const [file, html] of site) {
    assert.ok(existsSync(new URL(`../dist/${file}`, import.meta.url)) && read(file) === html, `${file} is out of date: run npm run build:solutions`);
  }
});

test('building again changes nothing', () => {
  const once = renderSite(read('solutions.html'));
  const twice = renderSite(once.get('solutions.html'));
  for (const [file, html] of once) assert.equal(twice.get(file), html, file);
});

test('each chamber page shows its equipment in order, each with its note', () => {
  for (const [id, chamber] of Object.entries(CHAMBERS)) {
    const page = read(chamber.page);
    assert.ok(page.includes(`<title>${esc(chamber.name)} | JK Enterprises</title>`), `${id} title`);
    assert.ok(page.includes(`<h1 class="page-title">${esc(chamber.name)}</h1>`), `${id} heading`);
    let from = 0;
    for (const item of chamber.items) {
      const at = page.indexOf(`>${esc(EQUIPMENT[item.id].name)}</h4>`, from);
      assert.ok(at >= from, `${id}: ${item.id} missing or out of order`);
      from = at + 1;
      assert.ok(page.includes(esc(whyFor(id, item))), `${id}: no note for ${item.id}`);
    }
    assert.ok(page.includes(`data-service="${id}"`), `${id}: Enquire button chooses the chamber`);
    assert.ok(page.includes('href="./solutions.html"'), `${id}: links back to Our solutions`);
    assert.ok(page.includes('href="./estimate.html"'), `${id}: links to the estimate`);
    for (const other of Object.values(CHAMBERS)) {
      if (other !== chamber) assert.ok(page.includes(`href="./${other.page}"`), `${id}: links to ${other.page}`);
    }
    for (const row of chamber.conditions) assert.ok(page.includes(`<th scope="row">${esc(row.application)}</th><td>${row.temp}</td><td>${row.airflow}</td><td>${row.humidity}</td>`), `${id}: ${row.application}`);
    assert.equal(page.includes('<table class="chamber-conditions"'), chamber.conditions.length > 0, `${id}: conditions table only when the catalogue has a row`);
  }
});

test('each chamber page credits every photo it shows', () => {
  for (const [id, chamber] of Object.entries(CHAMBERS)) {
    const page = read(chamber.page);
    const credits = page.match(/<details class="photo-credits"[\s\S]*?<\/details>/)?.[0] ?? '';
    for (const [, src] of page.matchAll(/<img src="(\.\/images\/(?:solutions|equipment)\/[\w-]+\.webp)"/g)) {
      if (CREDITS[src]) assert.ok(credits.includes(`href="${CREDITS[src].url}"`), `${id}: ${src} is not credited`);
    }
  }
});

test('cropped share-alike photos say the crop is shared under the same licence', () => {
  const credits = read('pea-chamber.html').match(/<details class="photo-credits"[\s\S]*?<\/details>/)[0];
  assert.match(credits, /Cold Room”<\/a> by Ostar dcsf, <a [^>]+>CC BY-SA 3\.0<\/a>, cropped; this cropped version is shared under the same licence\./);
  assert.match(credits, /Cold Room Products[^<]*”<\/a> by Mesadbal, <a [^>]+>CC BY 4\.0<\/a>, cropped\./);
});

test('an ampersand is escaped once', () => {
  const page = read('meat-fish-chamber.html');
  assert.ok(page.includes('Meat &amp; fish chamber'));
  for (const chamber of Object.values(CHAMBERS)) {
    const html = read(chamber.page);
    assert.ok(!html.includes('&amp;amp;'), `${chamber.page} escapes twice`);
    assert.ok(!/&(?![a-z]+;|#\d+;)/i.test(html), `${chamber.page} has a bare &`);
  }
});
