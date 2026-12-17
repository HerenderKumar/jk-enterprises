import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBill, tableColumns, showsHsn } from '../dist/bills-pdf.js';
import { PRODUCTS, quoteRooms, roomItems } from '../dist/bill-maths.js';

const photo = file => `data:image/jpeg;base64,${readFileSync(new URL(`../dist/${file.slice(2)}`, import.meta.url)).toString('base64')}`;
const item = (id, quantity) => {
  const product = PRODUCTS.find(entry => entry.id === id);
  return { ...product, quantity, price: product.price || 45000, image: product.image ? photo(product.image) : '' };
};
const items = [item('panel-100', 505), item('slab', 120), item('machine-3', 2), item('door', 1)];
const party = { name: 'Sample Customer', address: 'Kundli, Sonepat', phone: '98123 45678', state: '06' };
const bill = type => ({ type, number: `${type}/2026-27/1`, date: '2026-12-15', party, items, payment: { beneficiary: 'JK Enterprises' } });
const images = file => (file.doc.output().match(/\/Subtype \/Image/g) ?? []).length;

test('every bill type builds a PDF for four items', () => {
  for (const type of ['quotation', 'invoice', 'po', 'delivery']) {
    const file = createBill(bill(type));
    // The quotation's photo rows are tall, so its terms and signature go to page 2.
    assert.equal(file.doc.getNumberOfPages(), type === 'quotation' ? 2 : 1, type);
    assert.match(file.name, /^JK-Enterprises-[\w-]+\.pdf$/);
  }
});

test('a tax invoice for another state also fits on one page', () => {
  const file = createBill({ ...bill('invoice'), party: { ...party, state: '07' }, otherCharges: 500 });
  assert.equal(file.doc.getNumberOfPages(), 1);
  assert.equal(file.totals.interstate, true);
});

test('only the quotation carries product photos', () => {
  // The two panel rows share one photo, which the PDF stores once.
  assert.equal(images(createBill(bill('quotation'))), 3);
  assert.equal(images(createBill(bill('invoice'))), 0);
  assert.equal(images(createBill(bill('po'))), 0);
});

test('a long bill continues onto more pages', () => {
  const many = Array.from({ length: 30 }, (_, index) => item(index % 2 ? 'door' : 'panel-60', index + 1));
  assert.ok(createBill({ ...bill('po'), items: many }).doc.getNumberOfPages() >= 2);
  assert.ok(createBill({ ...bill('quotation'), items: many }).doc.getNumberOfPages() >= 4);
});

test('a bill with empty rows and no customer still builds', () => {
  const file = createBill({ type: 'quotation', items: [{}] });
  assert.equal(file.doc.getNumberOfPages(), 1);
  assert.equal(file.name, 'JK-Enterprises-Quotation-draft.pdf');
  assert.equal(file.totals.grandTotal, 0);
});

test('an unknown bill type is refused', () => {
  assert.throws(() => createBill({ type: 'receipt', items: [] }), /Unknown bill type/);
});

const rooms = { rooms: Array(4).fill({ length: 30, breadth: 20, height: 10 }), layout: 'connected', thickness: 100, slab: false };
const roomBill = (input, extra = {}) => {
  const rows = roomItems(quoteRooms(input)).map(entry => ({ ...item(entry.preset, entry.quantity), ...entry, roomKey: entry.key }));
  return { ...bill('quotation'), items: rows, rooms: input, ...extra };
};
const pages = file => file.doc.getNumberOfPages();

test('a quotation with rooms adds the room details and layout drawing', () => {
  const without = createBill({ ...roomBill(rooms), rooms: undefined });
  const withRooms = createBill(roomBill(rooms));
  assert.equal(withRooms.totals.grandTotal, 242077500);
  // The drawing adds content: the PDF grows.
  assert.ok(withRooms.doc.output().length > without.doc.output().length);
  assert.ok(pages(withRooms) >= 1);
});

test('rooms the estimate cannot quote are left out instead of breaking the PDF', () => {
  const file = createBill({ ...roomBill(rooms), rooms: { ...rooms, rooms: [{ length: 30, breadth: '', height: 10 }] } });
  assert.ok(pages(file) >= 1);
});

test('many rooms of different sizes get a room list, and extras get their own section', () => {
  const mixed = { ...rooms, rooms: Array.from({ length: 12 }, (_, index) => ({ length: 20 + index, breadth: 10, height: 10 })), layout: 'separate' };
  const plain = createBill(roomBill(mixed));
  const extras = createBill(roomBill(mixed, { extras: { perRoom: 1, rooms: [1, 2, 3] } }));
  assert.ok(pages(extras) >= pages(plain));
  assert.ok(extras.doc.output().length > plain.doc.output().length);
  // An extras choice the estimate refuses is left out.
  assert.equal(pages(createBill(roomBill(mixed, { extras: { perRoom: 9, rooms: [1] } }))), pages(plain));
});

test('every bill type can print an HSN/SAC column, and every layout fills the page width', () => {
  for (const type of ['quotation', 'invoice', 'po', 'delivery']) {
    for (const interstate of [false, true]) {
      for (const hsn of [false, true]) {
        const columns = tableColumns(type, { interstate }, hsn);
        assert.equal(columns.reduce((sum, column) => sum + column.width, 0), 182, `${type} ${interstate} ${hsn}`);
        assert.equal(columns.some(column => column.label.join(' ') === 'HSN/SAC'), hsn, `${type} ${hsn}`);
      }
    }
  }
  assert.equal(showsHsn({}, 'invoice'), true);
  assert.equal(showsHsn({}, 'delivery'), true);
  assert.equal(showsHsn({}, 'quotation'), false);
  assert.equal(showsHsn({ hsn: true }, 'po'), true);
  assert.equal(showsHsn({ hsn: false }, 'invoice'), false);
  for (const type of ['quotation', 'invoice', 'po', 'delivery']) {
    const coded = items.map((entry, index) => ({ ...entry, hsn: ['94069030', '94069030', '84186990', '84189900'][index] }));
    assert.equal(createBill({ ...bill(type), items: coded, hsn: true }).doc.getNumberOfPages(), type === 'quotation' ? 2 : 1, type);
  }
});
