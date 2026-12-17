import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { estimateInstallation, quoteInstallation } from '../dist/installation-price.js';
import { amountInWords, quotationContent, createQuotation, extrasContent, extrasNote } from '../dist/quotation-pdf.js';
import { quoteExtras } from '../dist/extra-machines.js';

const fourRooms = Array(4).fill({ length: 30, breadth: 20, height: 10 });
const mixedRooms = [
  { length: 30, breadth: 10, height: 8 },
  { length: 50, breadth: 8, height: 10 }
];
const customer = { name: 'Sample Customer', business: 'Sample business name', phone: '98765 43210', city: 'Sonepat' };
const now = new Date(2026, 11, 14, 16, 42, 5);
const pageCount = file => file.doc.getNumberOfPages();

test('the approved shared-wall quotation breaks down into the approved figures', () => {
  const quote = quoteInstallation(fourRooms, 100, 'connected');
  assert.equal(quote.area, 505);
  assert.equal(quote.rate, 2250);
  assert.equal(quote.panels, 1136250);
  assert.equal(quote.gst, 204525);
  assert.equal(quote.subtotal, 2216250);
  assert.equal(quote.total, 2420775);
  assert.deepEqual(quote.machines.map(({ tons, count, price, cost }) => [tons, count, price, cost]), [[3, 8, 135000, 1080000]]);
});

test('the approved separate-rooms quotation breaks down into the approved figures', () => {
  const quote = quoteInstallation(fourRooms, 100, 'separate');
  assert.deepEqual([quote.area, quote.panels, quote.gst, quote.subtotal, quote.total], [589, 1325250, 238545, 2405250, 2643795]);
});

test('the quotation total always equals the estimate shown on the page', () => {
  for (const rooms of [fourRooms, mixedRooms, [{ length: 17.5, breadth: 11.25, height: 9 }]]) {
    for (const thickness of [60, 80, 100, 150]) {
      for (const layout of ['connected', 'separate']) {
        const quote = quoteInstallation(rooms, thickness, layout);
        assert.equal(quote.total, Math.round(estimateInstallation(rooms, thickness, layout)));
        assert.equal(quote.subtotal + quote.gst, quote.total);
      }
    }
  }
});

test('amounts are written in Indian words', () => {
  assert.equal(amountInWords(2420775), 'Rupees twenty-four lakh twenty thousand seven hundred and seventy-five only');
  assert.equal(amountInWords(2643795), 'Rupees twenty-six lakh forty-three thousand seven hundred and ninety-five only');
  assert.equal(amountInWords(10000000), 'Rupees one crore only');
  assert.equal(amountInWords(200005), 'Rupees two lakh and five only');
  assert.equal(amountInWords(1230000000), 'Rupees one hundred and twenty-three crore only');
  assert.equal(amountInWords(513), 'Rupees five hundred and thirteen only');
});

test('the quotation states number, dates, quantities, rates and amounts', () => {
  const content = quotationContent(quoteInstallation(fourRooms, 100, 'connected'), now);
  assert.equal(content.number, 'JK-20261214-164205');
  assert.equal(content.date, '14 December 2026');
  assert.equal(content.validUntil, '29 December 2026');
  assert.deepEqual(content.facts, [['Rooms', '4'], ['Size of each', '30 × 20 × 10 ft'], ['Layout', 'Shared walls'], ['Panels', '100 mm']]);
  assert.deepEqual(content.items, [
    { name: 'Insulated panels, 100 mm', detail: 'Panel area after door openings and shared walls', quantity: '505 m²', rate: '₹2,250 per m²', amount: '₹11,36,250' },
    { name: 'Refrigeration machine, 3 ton', detail: '2 machines for each room', quantity: '8', rate: '₹1,35,000 each', amount: '₹10,80,000' }
  ]);
  assert.deepEqual([content.subtotal, content.gst, content.total], ['₹22,16,250', '₹2,04,525', '₹24,20,775']);
});

test('a single room is not described as sharing walls', () => {
  const content = quotationContent(quoteInstallation([fourRooms[0]], 100, 'connected'), now);
  assert.deepEqual(content.facts, [['Rooms', '1'], ['Size', '30 × 20 × 10 ft'], ['Panels', '100 mm']]);
  assert.equal(content.items[0].detail, 'Panel area after the door opening');
  assert.equal(content.items[1].detail, undefined);
});

test('rooms of different sizes are each listed with the machines they need', () => {
  const content = quotationContent(quoteInstallation(mixedRooms, 80, 'separate'), now);
  assert.deepEqual(content.roomSizes, [['Room 1', '30 × 10 × 8 ft'], ['Room 2', '50 × 8 × 10 ft']]);
  assert.deepEqual(content.items.slice(1).map(item => [item.name, item.detail, item.quantity]), [
    ['Refrigeration machine, 2 ton', 'For room 2', '2'],
    ['Refrigeration machine, 3 ton', 'For room 1', '1']
  ]);
});

test('the PDF is one page for ordinary quotations and adds a room list when there are many sizes', () => {
  const make = rooms => createQuotation(quoteInstallation(rooms, 100, 'connected'), customer, now);
  const file = make(fourRooms);
  assert.equal(file.name, 'JK-Enterprises-quotation-20261214-164205.pdf');
  assert.equal(Buffer.from(file.doc.output('arraybuffer')).subarray(0, 5).toString(), '%PDF-');
  assert.equal(pageCount(file), 1);
  assert.equal(pageCount(make(mixedRooms)), 1);
  assert.equal(pageCount(make(Array.from({ length: 12 }, (_, i) => ({ length: 20 + i, breadth: 12, height: 9 })))), 2);
  assert.equal(pageCount(make(Array.from({ length: 100 }, (_, i) => ({ length: 20 + i, breadth: 12, height: 9 })))), 4);
});

test('the logo and signature are drawn as solid shapes, not outlines', () => {
  const { doc } = createQuotation(quoteInstallation(fourRooms, 100, 'connected'), customer, now);
  const file = Buffer.from(doc.output('arraybuffer'));
  const start = file.indexOf('stream\n') + 7;
  const page = inflateSync(file.subarray(start, file.indexOf('endstream', start))).toString('latin1');
  // Collect every path with how it is painted: f or f* fills it, S only strokes it.
  const shapes = [];
  let curves = 0;
  for (const line of page.split('\n')) {
    const operator = line.trim().split(/\s+/).at(-1);
    if (operator === 'c') curves++;
    if (['f', 'f*', 'S', 'B', 'B*', 'n'].includes(operator)) { shapes.push({ curves, operator }); curves = 0; }
    if (operator === 'rg' || operator === 'RG' || operator === 'BT') assert.equal(curves, 0, 'a shape was left unpainted');
  }
  const detailed = shapes.filter(shape => shape.curves > 100);
  assert.deepEqual(detailed.map(shape => shape.operator), ['f', 'f', 'f*'], 'logo name, logo tagline and signature');
});

test('the estimate page asks for customer details and loads the PDF code only when needed', () => {
  const page = readFileSync(new URL('../dist/estimate.html', import.meta.url), 'utf8');
  const script = readFileSync(new URL('../dist/estimator.js', import.meta.url), 'utf8');
  const form = page.match(/<form id="quotation-form">(.*?)<\/form>/s)[1];
  for (const field of ['name', 'phone', 'city']) assert.match(form, new RegExp(`<input name="${field}"[^>]* required`));
  assert.match(form, /<input name="business"(?![^>]* required)/);
  assert.ok(!page.includes('quotation-pdf.js'));
  assert.match(script, /import\('\.\/quotation-pdf\.js'\)/);
  assert.ok(!/^import .*quotation-pdf/m.test(script));
});

const eightRooms = Array(8).fill({ length: 15, breadth: 10, height: 10 });

test('the extra machines get their own quotation, tied to the main one', () => {
  const quote = quoteInstallation(eightRooms, 60, 'separate');
  const page = extrasContent(quote, quoteExtras(quote, { perRoom: 1, rooms: [1, 2, 3, 4, 5, 6, 7, 8] }), now);
  assert.equal(page.number, 'JK-20261214-164205-X');
  assert.equal(page.reference, 'In addition to quotation JK-20261214-164205');
  assert.equal(page.heading, 'WITH EXTRA MACHINES');
  assert.deepEqual(page.items, [{ name: 'Extra refrigeration machine, 2 ton', detail: '1 extra in each of 8 rooms', quantity: '8', rate: '₹1,10,000 each', amount: '₹8,80,000' }]);
  assert.deepEqual(page.summary, [['Main quotation (page 1)', '₹19,06,010'], ['Extra machines', '₹8,80,000']]);
  assert.deepEqual([page.totalLabel, page.total, page.words], ['Total with extra machines', '₹27,86,010', 'Rupees twenty-seven lakh eighty-six thousand and ten only']);
  assert.equal(page.combined, undefined);
  assert.deepEqual(page.notes, ['Total with extra machines = quotation JK-20261214-164205 + these extra machines.', 'Each extra machine is the same size as the machine quoted for its room.', 'Final price is confirmed after a site visit.']);
});

test('page 1 points to the extras page and its full amount', () => {
  const q4 = quoteInstallation(fourRooms, 100, 'connected');
  const extras = quoteExtras(q4, { perRoom: 1, rooms: [1, 2] });
  const full = (q4.total + 2 * q4.rooms[0].machine.price).toLocaleString('en-IN');
  assert.equal(extrasNote(extras, 2), `Extra machines are quoted on page 2. Total with extra machines: ₹${full}.`);
  assert.equal(extrasNote(extras, 5), `Extra machines are quoted on page 5. Total with extra machines: ₹${full}.`);
  // Page 1 gains exactly one line of text (the note) and one bullet, nothing else.
  const firstPage = file => {
    const bytes = Buffer.from(file.doc.output('arraybuffer'));
    const start = bytes.indexOf('stream\n') + 7;
    const page = inflateSync(bytes.subarray(start, bytes.indexOf('endstream', start))).toString('latin1');
    return { texts: page.match(/\bBT\b/g).length, curves: page.match(/ c\n/g).length };
  };
  const plain = firstPage(createQuotation(q4, customer, now));
  const added = firstPage(createQuotation(q4, customer, now, extras));
  assert.deepEqual([added.texts - plain.texts, added.curves > plain.curves], [1, true]);
});

test('extra machines for rooms of different sizes say which rooms they are for', () => {
  const quote = quoteInstallation(mixedRooms, 80, 'separate');
  const details = choice => extrasContent(quote, quoteExtras(quote, choice), now).items.map(item => item.detail);
  assert.deepEqual(details({ perRoom: 2, rooms: [1, 2] }), ['2 extra in room 2', '2 extra in room 1']);
  const sixRooms = quoteInstallation([...mixedRooms, ...mixedRooms, ...mixedRooms], 80, 'separate');
  assert.deepEqual(extrasContent(sixRooms, quoteExtras(sixRooms, { perRoom: 1, rooms: [1, 3, 5] }), now).items.map(i => i.detail), ['1 extra in each of rooms 1, 3 and 5']);
  const one = quoteInstallation([mixedRooms[0]], 80);
  assert.equal(extrasContent(one, quoteExtras(one, { perRoom: 1, rooms: [1] }), now).items[0].detail, undefined);
});

test('the extras page is added last and only when extras are chosen', () => {
  const make = (rooms, extras) => { const q = quoteInstallation(rooms, 100, 'connected'); return pageCount(createQuotation(q, customer, now, extras && quoteExtras(q, extras))); };
  assert.equal(make(fourRooms, null), 1);
  assert.equal(make(fourRooms, { perRoom: 1, rooms: [1, 2] }), 2);
  const twelve = Array.from({ length: 12 }, (_, i) => ({ length: 20 + i, breadth: 12, height: 9 }));
  assert.equal(make(twelve, { perRoom: 1, rooms: [3] }), 3);
});

test('the floor slab gets its own line on page 1, and only when chosen', () => {
  const one = quoteInstallation([{ length: 10, breadth: 10, height: 8 }], 60, 'connected', { slab: true });
  const content = quotationContent(one, now);
  assert.equal(content.items[0].name, 'Insulated panels, 60 mm');
  assert.deepEqual(content.items[1], { name: 'Floor slab', detail: 'Floor area of the room', quantity: '10 m²', rate: '₹850 per m²', amount: '₹8,500' });
  assert.deepEqual([content.subtotal, content.gstLabel, content.gst, content.total], ['₹1,88,800', 'GST at 18% on panels and slab', '₹14,184', '₹2,02,984']);
  const many = quoteInstallation(fourRooms, 100, 'connected', { slab: true });
  assert.equal(quotationContent(many, now).items[1].detail, 'Floor area of all rooms');
  const none = quotationContent(quoteInstallation(fourRooms, 100, 'connected'), now);
  assert.ok(!none.items.some(item => item.name.startsWith('Floor slab')));
  assert.equal(none.gstLabel, 'GST at 18% on panels');
  const extras = extrasContent(many, quoteExtras(many, { perRoom: 1, rooms: [1] }), now);
  assert.equal(extras.summary[0][1], quotationContent(many, now).total);
});

// Where the lowest navy shape on page 1 (the total box) ends, in mm from the top.
function totalBoxBottom(file) {
  const bytes = Buffer.from(file.doc.output('arraybuffer'));
  const start = bytes.indexOf('stream\n') + 7;
  const page = inflateSync(bytes.subarray(start, bytes.indexOf('endstream', start))).toString('latin1');
  const navy = [24, 59, 70].map(value => value / 255);
  let filling = false, ys = [], bottom = 0;
  for (const line of page.split('\n')) {
    const parts = line.trim().split(/\s+/);
    const operator = parts.at(-1);
    if (operator === 'rg') filling = parts.slice(0, 3).every((value, index) => Math.abs(Number(value) - navy[index]) < .006);
    else if (['m', 'l', 'c'].includes(operator)) for (let i = 1; i < parts.length - 1; i += 2) ys.push(Number(parts[i]));
    else if (operator === 're') ys.push(Number(parts[1]), Number(parts[1]) + Number(parts[3]));
    else if (['f', 'f*', 'S', 'B', 'B*', 'n'].includes(operator)) {
      if (filling && ys.length) bottom = Math.max(bottom, 297 - Math.min(...ys) / (72 / 25.4));
      ys = [];
    }
  }
  return bottom;
}

test('a crowded page 1 keeps its total above "Please note"', () => {
  const sizes = [{ length: 10, breadth: 10, height: 8 }, { length: 15, breadth: 20, height: 10 }, { length: 25, breadth: 20, height: 10 }];
  const quote = quoteInstallation(sizes, 60, 'separate', { slab: true });
  assert.deepEqual(quote.machines.map(machine => machine.tons), [2, 3, 5]);
  const long = {
    name: 'Bhupinder Singh Rathore and Sons Agro Cold Stores', business: 'Rathore Brothers Fresh Fruit and Vegetable Cold Chain Ltd',
    phone: '+91 98765 43210', city: 'Kundli Industrial Area Phase Two, Sonepat District'
  };
  for (const who of [customer, long]) {
    const bottom = totalBoxBottom(createQuotation(quote, who, now));
    assert.ok(bottom > 200 && bottom <= 226, `total box ends at ${bottom.toFixed(1)} mm; "Please note" starts at 227 mm`);
  }
});

// Page 1's drawing for four rooms, as approved before quotation codes existed (contact email updated to jkcoldstorage, and the website to jkcoldstorage.com, on 2026-12-17).
const APPROVED_PAGE_ONE = 'f746337388e5001241518db0cd3252fc0f577b93fccbd7116e10b89e53153b82';
const pageOne = doc => {
  const file = Buffer.from(doc.output('arraybuffer'));
  const start = file.indexOf('stream\n') + 7;
  return inflateSync(file.subarray(start, file.indexOf('endstream', start)));
};

test('a quotation made while logged out prints its code; one without a code is unchanged', async () => {
  const { createHash } = await import('node:crypto');
  const quote = quoteInstallation(fourRooms, 100, 'connected');
  const plain = createQuotation(quote, customer, now);
  const coded = createQuotation(quote, customer, now, null, { code: 'K7QFM2XP9A' });
  assert.equal(createHash('sha256').update(pageOne(plain.doc)).digest('hex'), APPROVED_PAGE_ONE);
  assert.ok(pageOne(coded.doc).length > pageOne(plain.doc).length);
  assert.equal(pageCount(coded), 1);
  const extras = quoteExtras(quote, { perRoom: 1, rooms: [1, 2] });
  assert.equal(pageCount(createQuotation(quote, customer, now, extras, { code: 'K7QFM2XP9A' })), 2);
});
