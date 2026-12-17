// Builds the "Our solutions" cards and credits, and one page per chamber, from
// chamber-equipment.js and photo-credits.js. dist/solutions.html is the page
// shell: its header, menu, footer and enquiry form are copied onto every
// chamber page and the "page not found" page (404.html). Also writes
// sitemap.xml. Run: npm run build:solutions (test/solution-pages.test.js
// fails when dist/ is out of date).
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { EQUIPMENT, CHAMBERS, OVERALL, PANEL_NOTE, PHOTO_ALT, whyFor } from './chamber-equipment.js';
import { CREDITS } from './photo-credits.js';

// The live site's address, for canonical links and link previews.
export const SITE = 'https://jkcoldstorage.com/';
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const chamberPhoto = chamber => `./images/solutions/${chamber.image.file}`;

const VERSION_LABEL = {
  chilled: () => 'For chilled rooms',
  frozen: () => 'For frozen rooms',
  blast: figures => `For blast freezing, ${figures.temp}`,
  medium: figures => `Medium temperature, ${figures.temp}`,
  low: figures => `Low temperature, ${figures.temp}`,
  any: () => ''
};

function creditLine(label, credit) {
  const title = credit.title ? `“${escape(credit.title)}”` : 'Photo';
  const crop = !credit.cropped ? '' : credit.licence.includes('BY-SA') ? ', cropped; this cropped version is shared under the same licence' : ', cropped';
  return `<li>${escape(label)}: <a href="${escape(credit.url)}" rel="noopener noreferrer">${title}</a> by ${escape(credit.author)}, `
    + `<a href="${escape(credit.licenceUrl)}" rel="noopener noreferrer">${escape(credit.licence)}</a>${crop}.</li>`;
}

function card([id, chamber], index) {
  const { image } = chamber;
  return `<a class="service-card solution-card" id="${id}" href="./${chamber.page}" data-band="${chamber.band}">`
    + `<div class="solution-art band-${chamber.band}"><img src="${chamberPhoto(chamber)}" width="${image.width}" height="${image.height}" alt="${escape(image.alt)}" loading="${index < 3 ? 'eager' : 'lazy'}" decoding="async"><span class="temp-chip"><i></i>${escape(chamber.temp)}</span></div>`
    + `<div class="service-content"><span class="service-type">${escape(chamber.type)}</span><h3>${escape(chamber.name)}<span>↗</span></h3><p>${escape(chamber.blurb)}</p>`
    + `<span class="solution-specs">${chamber.specs.map(spec => `<span>${escape(spec)}</span>`).join('')}</span><span class="service-link">See equipment <span>→</span></span></div></a>`;
}

function item(chamberId, entry) {
  const product = EQUIPMENT[entry.id];
  const figures = product.versions[entry.version];
  const facts = [
    figures.capacity && `Capacity ${figures.capacity}`,
    figures.fins && `Fin spacing ${figures.fins}`,
    figures.refrigerants && `Refrigerants: ${figures.refrigerants}`
  ].filter(Boolean);
  const label = VERSION_LABEL[entry.version](figures);
  const photo = product.photo
    ? `<img src="${product.photo}" alt="${escape(PHOTO_ALT[product.photo] ?? '')}" width="240" height="180" loading="lazy" decoding="async">`
    : '<span class="equipment-no-photo">No photo</span>';
  return `<li class="equipment-item">${photo}<div class="equipment-text"><h4 class="equipment-name">${escape(product.name)}</h4>`
    + (label ? `<p class="equipment-version">${escape(label)}</p>` : '')
    + `<p class="equipment-use">${escape(product.use)}</p>`
    + `<p class="equipment-why"><strong>Why here:</strong> ${escape(whyFor(chamberId, entry))}</p>`
    + (facts.length ? `<ul class="equipment-figures">${facts.map(fact => `<li>${escape(fact)}</li>`).join('')}</ul>` : '')
    + '</div></li>';
}

function equipmentGroups(chamberId, chamber) {
  return ['cooler', 'compressor', 'panel'].map(kind => {
    const items = chamber.items.filter(entry => EQUIPMENT[entry.id].kind === kind);
    const heading = kind === 'cooler' ? (items.length === 1 ? 'Cooler unit' : 'Cooler units')
      : kind === 'compressor' ? 'Outdoor compressor unit — choose one'
      : items.length > 1 ? 'Control panel — choose one' : 'Control panel';
    return `<section class="equipment-group" aria-labelledby="group-${kind}"><h3 id="group-${kind}">${heading}</h3>`
      + (kind === 'panel' ? `<p class="equipment-group-note">${escape(PANEL_NOTE)}</p>` : '')
      + `<ul class="equipment-list">${items.map(entry => item(chamberId, entry)).join('')}</ul></section>`;
  }).join('\n');
}

function conditionsTable(chamber) {
  if (!chamber.conditions.length) return '';
  const rows = chamber.conditions.map(row => `<tr><th scope="row">${escape(row.application)}</th><td>${escape(row.temp)}</td><td>${escape(row.airflow)}</td><td>${escape(row.humidity)}</td></tr>`);
  return `<section class="chamber-section wrap" aria-labelledby="conditions-title">
<h2 class="chamber-h2" id="conditions-title">Typical conditions</h2>
<div class="table-scroll"><table class="chamber-conditions"><thead><tr><th scope="col">Use</th><th scope="col">Temperature</th><th scope="col">Airflow</th><th scope="col">Humidity</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
</section>`;
}

function pageCredits(chamber) {
  const lines = [];
  const own = CREDITS[chamberPhoto(chamber)];
  if (own) lines.push(creditLine(chamber.name, own));
  const byUrl = new Map();
  for (const entry of chamber.items) {
    const product = EQUIPMENT[entry.id];
    const credit = product.photo && CREDITS[product.photo];
    if (!credit) continue;
    const names = byUrl.get(credit.url)?.names ?? [];
    if (!names.includes(product.name)) names.push(product.name);
    byUrl.set(credit.url, { credit, names });
  }
  for (const { credit, names } of byUrl.values()) lines.push(creditLine(names.join(', '), credit));
  return lines.join('\n');
}

const withArticle = name => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name[0].toLowerCase()}${name.slice(1)}`;

function chamberMain(id, chamber) {
  const { image } = chamber;
  const enquire = `<button class="button dark" type="button" data-service="${id}">Enquire about this chamber <span aria-hidden="true">→</span></button>`;
  const others = Object.values(CHAMBERS).filter(other => other !== chamber)
    .map(other => `<li><a href="./${other.page}"><span class="other-temp">${escape(other.temp)}</span>${escape(other.name)}</a></li>`).join('');
  return `<main id="main">
<section class="chamber-hero wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="./solutions.html">Our solutions</a><span aria-hidden="true">/</span><span aria-current="page">${escape(chamber.name)}</span></nav>
<div class="chamber-hero-grid">
<div class="chamber-hero-text">
<p class="eyebrow">${escape(chamber.type)}</p>
<h1 class="page-title">${escape(chamber.name)}</h1>
<p class="chamber-lede">${escape(chamber.blurb)}</p>
<span class="solution-specs">${chamber.specs.map(spec => `<span>${escape(spec)}</span>`).join('')}</span>
<div class="chamber-actions">${enquire}<a class="button ghost" href="./estimate.html">Get an installation estimate</a></div>
</div>
<div class="chamber-photo solution-art band-${chamber.band}"><img src="${chamberPhoto(chamber)}" width="${image.width}" height="${image.height}" alt="${escape(image.alt)}" fetchpriority="high" decoding="async"><span class="temp-chip"><i></i>${escape(chamber.temp)}</span></div>
</div>
</section>
${conditionsTable(chamber)}
<section class="chamber-section wrap" aria-labelledby="equipment-title">
<p class="eyebrow">WHAT GOES INTO IT</p>
<h2 class="chamber-h2" id="equipment-title">Equipment for this chamber</h2>
<p class="chamber-intro">Every chamber needs cooler units inside, an outdoor compressor unit and a control panel. These are the ones that suit ${escape(withArticle(chamber.name))}, and why.</p>
${equipmentGroups(id, chamber)}
<p class="equipment-note">Catalogue ranges: cooler units ${OVERALL.cooler}, outdoor compressor units ${OVERALL.compressor}. We size each part to your room.</p>
</section>
<section class="wrap chamber-section">
<div class="cta-band solution-cta">
<div>
<p class="eyebrow">NEXT STEP</p>
<h2>Planning ${escape(withArticle(chamber.name))}?</h2>
<p>Tell us what you store and how much, and we’ll plan the chamber and size each part for you.</p>
</div>
${enquire}
</div>
</section>
<section class="wrap chamber-section" aria-labelledby="others-title">
<h2 class="chamber-h2" id="others-title">Other chambers</h2>
<ul class="other-chambers">${others}</ul>
<p class="spec-note">Conditions are typical for each use, and equipment figures are catalogue ranges. Exact conditions, capacity and equipment are confirmed for your product during enquiry. Equipment photos show typical equipment of each kind, not a particular make.</p>
<details class="photo-credits" id="photo-credits">
<summary>Photo credits</summary>
<ul>
${pageCredits(chamber)}
</ul>
</details>
</section>
</main>`;
}

function replaceMarked(html, name, content) {
  const pattern = new RegExp(`<!-- ${name} -->[\\s\\S]*?<!-- /${name} -->`);
  if (!pattern.test(html)) throw new Error(`solutions.html has no <!-- ${name} --> marker`);
  return html.replace(pattern, () => `<!-- ${name} -->\n${content}\n<!-- /${name} -->`);
}

// Returns Map(file name in dist/ → html) for solutions.html and the 12 chamber pages.
export function renderSite(solutionsHtml) {
  const entries = Object.entries(CHAMBERS);
  let solutions = replaceMarked(solutionsHtml, 'chambers', entries.map(card).join('\n'));
  solutions = replaceMarked(solutions, 'credits', entries
    .filter(([, chamber]) => CREDITS[chamberPhoto(chamber)])
    .map(([, chamber]) => creditLine(chamber.name, CREDITS[chamberPhoto(chamber)])).join('\n'));

  const start = solutions.indexOf('<main id="main">');
  const end = solutions.indexOf('</main>') + '</main>'.length;
  if (start < 0 || end < start) throw new Error('solutions.html has no <main id="main">');
  const site = new Map([['solutions.html', solutions]]);
  for (const [id, chamber] of entries) {
    const title = escape(`${chamber.name} | JK Enterprises`);
    const description = escape(`${chamber.name}: ${chamber.blurb} The cooler units, outdoor compressor units and control panels it needs, and why.`);
    // The link preview (og:) and canonical address follow the page's own title, description and address.
    const head = solutions.slice(0, start)
      .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${description}">`)
      .replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${title}">`)
      .replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${description}">`)
      .replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${SITE}${chamber.page}">`)
      .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${SITE}${chamber.page}">`)
      .replace(/ aria-current="page"/g, '');
    site.set(chamber.page, head + chamberMain(id, chamber) + solutions.slice(end));
  }
  site.set('404.html', notFoundPage(solutions.slice(0, start), solutions.slice(end)));
  site.set('sitemap.xml', sitemap(entries.map(([, chamber]) => chamber.page)));
  return site;
}

// GitHub Pages shows 404.html for any missing address, at that address, so every
// link and file in it starts from the site root ("/") instead of "./". It is kept
// out of search results and has no link preview.
const NOT_FOUND_MAIN = `<main id="main"><section class="process wrap section" id="not-found"><div class="section-heading"><div><p class="eyebrow">ERROR 404</p><h1 class="page-title">Page not found</h1></div><p>This page has moved, or the link has a typo. <br>Try the menu above, or start again from the home page.</p></div><div class="cta-band"><div><span class="eyebrow">KEEP EXPLORING</span><h2>Cold storage,<br>built around you.</h2></div><a class="button dark" href="/">Back to the home page <span>↗</span></a></div></section></main>`;

function notFoundPage(head, tail) {
  const page = head
    .replace(/<title>[^<]*<\/title>/, '<title>Page not found | JK Enterprises</title><meta name="robots" content="noindex">')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="This page of the JK Enterprises website could not be found.">')
    .replace(/<link rel="canonical"[^>]*>\n?/, '')
    .replace(/<meta (?:property="og:|name="twitter:)[^>]*>\n?/g, '')
    .replace(/ aria-current="page"/g, '') + NOT_FOUND_MAIN + tail;
  return page.replace(/(href|src)="\.\//g, '$1="/').replace(/"\.\/vendor\//g, '"/vendor/');
}

// Every public page; the login, account and bills pages are left out.
function sitemap(chamberPages) {
  const urls = ['', 'solutions.html', 'process.html', 'estimate.html', ...chamberPages];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${SITE}${url}</loc></url>`).join('\n')}\n</urlset>\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dist = new URL('../dist/', import.meta.url);
  for (const [file, html] of renderSite(readFileSync(new URL('solutions.html', dist), 'utf8'))) writeFileSync(new URL(file, dist), html);
  console.log(`Wrote solutions.html, ${Object.keys(CHAMBERS).length} chamber pages, 404.html and sitemap.xml.`);
}
