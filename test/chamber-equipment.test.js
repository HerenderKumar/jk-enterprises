import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { EQUIPMENT, CHAMBERS, OVERALL, whyFor } from '../src/chamber-equipment.js';
import { CREDITS } from '../src/photo-credits.js';

const ids = ['cubical', 'cubical-large', 'blast-cooler', 'dual', 'angular', 'slim', 'flameproof',
  'recip-air', 'recip-water', 'scroll-air', 'scroll-water', 'semi-air', 'semi-water', 'two-stage',
  'panel-standard', 'panel-plc', 'panel-iot'];
const chamberIds = ['mushroom', 'banana', 'ice-cream', 'pea', 'apple', 'potato', 'onion', 'dairy', 'meat-fish', 'blast', 'pharma', 'dry-fruit'];
const kindOf = item => EQUIPMENT[item.id].kind;

test('every product from the catalogue is listed once', () => {
  assert.deepEqual(Object.keys(EQUIPMENT), ids);
  const count = kind => Object.values(EQUIPMENT).filter(product => product.kind === kind).length;
  assert.deepEqual([count('cooler'), count('compressor'), count('panel')], [7, 7, 3]);
  assert.deepEqual(OVERALL, { cooler: '1 kW to 50 kW', compressor: '1 HP to 50 HP' });
  for (const product of Object.values(EQUIPMENT)) assert.ok(product.name && product.use, product.name);
});

test('figures match the catalogue', () => {
  assert.equal(EQUIPMENT.cubical.versions.chilled.capacity, '1–28 kW');
  assert.equal(EQUIPMENT.cubical.versions.frozen.fins, '7 mm');
  assert.equal(EQUIPMENT['blast-cooler'].versions.blast.temp, '−25 to −40 °C');
  assert.equal(EQUIPMENT['scroll-water'].versions.medium.capacity, '1–65 kW');
  assert.equal(EQUIPMENT['semi-air'].versions.low.capacity, '1.5–30 kW');
  assert.equal(EQUIPMENT['two-stage'].versions.low.temp, '−40 to −25 °C');
  assert.equal(EQUIPMENT['recip-air'].versions.low.capacity, '0.8–3.5 kW');
  assert.match(EQUIPMENT['panel-iot'].use, /part-winding/);
  assert.equal(EQUIPMENT.cubical.name, 'Cubical cooler unit');
  assert.equal(EQUIPMENT['scroll-air'].name, 'Air-cooled scroll unit');
  assert.equal(EQUIPMENT['panel-plc'].name, 'PLC multi-system panel');
});

test('each chamber lists what it needs', () => {
  assert.deepEqual(Object.keys(CHAMBERS), chamberIds);
  for (const [id, chamber] of Object.entries(CHAMBERS)) {
    const kinds = chamber.items.map(kindOf);
    assert.ok(kinds.filter(kind => kind === 'cooler').length >= 1, `${id} cooler`);
    assert.ok(kinds.filter(kind => kind === 'compressor').length >= 2, `${id} compressor options`);
    assert.ok(kinds.includes('panel'), `${id} panel`);
    const allowed = ['ice-cream', 'pea', 'meat-fish', 'blast'].includes(id) ? ['frozen', 'blast', 'low', 'any']
      : id === 'pharma' ? ['chilled', 'frozen', 'medium', 'low', 'any'] : ['chilled', 'medium', 'any'];
    for (const item of chamber.items) {
      assert.ok(EQUIPMENT[item.id]?.versions[item.version], `${id}: ${item.id} has no ${item.version} version`);
      assert.ok(allowed.includes(item.version), `${id}: ${item.id} ${item.version}`);
    }
  }
});

test('chamber lists follow the design', () => {
  assert.deepEqual(CHAMBERS['ice-cream'].items.map(item => item.id),
    ['cubical', 'cubical-large', 'blast-cooler', 'scroll-air', 'semi-air', 'two-stage', 'panel-standard', 'panel-plc']);
  assert.deepEqual(CHAMBERS.blast.items.filter(item => kindOf(item) === 'cooler').map(item => item.id), ['blast-cooler']);
  assert.ok(Object.values(CHAMBERS).every(chamber => !chamber.items.some(item => item.id === 'flameproof')));
});

test('chamber temperatures follow the catalogue', () => {
  const temps = { mushroom: '15–18 °C', banana: '12–15 °C', 'ice-cream': '−18 to −25 °C', pea: '−18 to −20 °C', apple: '0–2 °C',
    potato: '2–4 °C', onion: '0–2 °C', dairy: '2–5 °C', 'meat-fish': '−20 to −25 °C', blast: 'Down to −40 °C', pharma: '5 to −15 °C', 'dry-fruit': '3–8 °C' };
  for (const [id, temp] of Object.entries(temps)) assert.equal(CHAMBERS[id].temp, temp, id);
});

test('pages are named after the chamber', () => {
  assert.deepEqual(Object.values(CHAMBERS).map(chamber => chamber.page), ['mushroom-chamber.html', 'banana-ripening-chamber.html',
    'ice-cream-chamber.html', 'pea-chamber.html', 'apple-ca-storage.html', 'potato-cold-storage.html', 'onion-storage.html',
    'dairy-chamber.html', 'meat-fish-chamber.html', 'blast-freezer.html', 'pharma-cold-room.html', 'dry-fruit-spice-storage.html']);
});

test('cards keep their text, photo and three specs', () => {
  for (const [id, chamber] of Object.entries(CHAMBERS)) {
    assert.ok(['frozen', 'chilled', 'ripening'].includes(chamber.band), `${id} band`);
    assert.ok(chamber.type && chamber.blurb.endsWith('.'), `${id} text`);
    assert.equal(chamber.specs.length, 3, `${id} specs`);
    assert.equal(chamber.specs[0], chamber.temp, `${id} first spec is the temperature`);
    assert.ok(existsSync(new URL(`../dist/images/solutions/${chamber.image.file}`, import.meta.url)), `${id} photo`);
    assert.ok(chamber.image.width > 0 && chamber.image.height > 0 && chamber.image.alt.length > 10, `${id} image`);
  }
  assert.equal(CHAMBERS.mushroom.type, 'GROWING ROOM');
  assert.equal(CHAMBERS['meat-fish'].name, 'Meat & fish chamber');
  assert.ok(!CHAMBERS.pharma.blurb.includes('2–8 °C'), 'pharma blurb contradicts its 5 to −15 °C');
});

test('every item in every chamber has a note on why it suits that chamber', () => {
  for (const [id, chamber] of Object.entries(CHAMBERS)) {
    for (const item of chamber.items) {
      const note = whyFor(id, item);
      assert.ok(typeof note === 'string' && note.length >= 20 && note.endsWith('.'), `${id}: ${item.id}:${item.version}`);
    }
    for (const key of Object.keys(chamber.why ?? {})) {
      assert.ok(chamber.items.some(item => `${item.id}:${item.version}` === key), `${id} has a note for ${key}, which it does not list`);
    }
  }
  assert.match(whyFor('potato', { id: 'cubical-large', version: 'chilled' }), /humidity/);
  assert.match(whyFor('blast', { id: 'two-stage', version: 'low' }), /−40 °C/);
});

test('conditions follow the catalogue table', () => {
  const row = (application, temp, airflow, humidity) => ({ application, temp, airflow, humidity });
  const expected = {
    mushroom: [row('Storage', '15–18 °C', 'Moderate', 'High')],
    banana: [row('Ripening', '12–15 °C', 'High', 'Normal')],
    'ice-cream': [row('Storage', '−18 to −25 °C', 'Moderate', 'Normal'), row('Hardening', 'Down to −30 °C', 'High', 'Normal')],
    pea: [row('Storage', '−18 to −20 °C', 'Moderate', 'Normal')],
    apple: [],
    potato: [row('Storage', '2–4 °C', 'High', 'High')],
    onion: [],
    dairy: [row('Storage', '2–5 °C', 'Moderate', 'Normal'), row('Blast chilling', 'Down to −5 °C', 'High', 'Normal')],
    'meat-fish': [row('Meat & chicken storage', '−20 to −25 °C', 'Moderate', 'Normal'), row('Meat & chicken blast freezing', 'Down to −35 °C', 'Very high', 'Normal'),
      row('Seafood storage', '−20 to −25 °C', 'Moderate', 'Normal'), row('Seafood blast freezing', 'Down to −40 °C', 'Very high', 'Normal')],
    blast: [row('Blast freezing', 'Down to −40 °C', 'Very high', 'Normal')],
    pharma: [row('Storage', '5 to −15 °C', 'Moderate', 'Normal')],
    'dry-fruit': [row('Storage', '3–8 °C', 'Moderate', 'Normal')]
  };
  for (const [id, rows] of Object.entries(expected)) assert.deepEqual(CHAMBERS[id].conditions, rows, id);
});

test('every photo shown exists and is credited', () => {
  const uncredited = ['apple.webp', 'dairy.webp', 'blast.webp']; // no credit before this change either
  for (const chamber of Object.values(CHAMBERS)) {
    if (!uncredited.includes(chamber.image.file)) assert.ok(CREDITS[`./images/solutions/${chamber.image.file}`], `${chamber.name} photo is not credited`);
  }
  for (const product of Object.values(EQUIPMENT)) {
    if (!product.photo) continue;
    assert.ok(existsSync(new URL(`../dist/${product.photo.slice(2)}`, import.meta.url)), `${product.name}: ${product.photo} missing`);
    assert.ok(CREDITS[product.photo], `${product.name} photo is not credited`);
  }
  for (const [path, credit] of Object.entries(CREDITS)) {
    assert.ok(credit.url.startsWith('https://') && credit.author && credit.licence && credit.licenceUrl.startsWith('https://'), path);
  }
});
