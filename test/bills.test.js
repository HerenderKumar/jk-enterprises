import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { billTotals, amountInWords, financialYear, defaultNumber, billNumber, money, BILL_TYPES, STATES, PRODUCTS, HOME_STATE, quoteRooms, roomsProblem, roomItems, extraMachines, extrasTotals } from '../dist/bill-maths.js';
import { quoteInstallation } from '../dist/installation-price.js';

const row = (quantity, price, gst = 18) => ({ quantity, price, gst });

test('the quotation photo figures come out the same', () => {
  // Three rows from the sample quotation, with other charges of 500.
  const totals = billTotals({ type: 'quotation', state: '24', items: [row(3, 2499), row(5, 1500), row(10, 2499)], otherCharges: 500 });
  assert.deepEqual(totals.rows.map(r => [r.amount, r.gst]), [[749700, 134946], [750000, 135000], [2499000, 449820]]);
  assert.equal(totals.subtotal, 3998700);
  assert.equal(totals.gst, 719766);
  assert.equal(totals.grandTotal, 4768466);
  assert.equal(money(totals.grandTotal), '₹47,684.66');
});

test('a customer in another state pays IGST, one in Haryana pays CGST and SGST', () => {
  const items = [row(3, 2499), row(5, 1500), row(5, 1999), row(5, 1299)];
  const away = billTotals({ type: 'invoice', state: '07', items, otherCharges: 500 });
  assert.equal(away.interstate, true);
  assert.equal(away.igst, 566766);
  assert.equal(away.cgst, 0);
  assert.equal(away.grandTotal, 3765466);

  const home = billTotals({ type: 'invoice', state: HOME_STATE, items });
  assert.equal(home.interstate, false);
  assert.equal(home.igst, 0);
  // Each half is rounded on its own, so CGST and SGST are always equal.
  assert.equal(home.cgst, home.sgst);
  assert.deepEqual(home.rows[0], { amount: 749700, gst: 134946, cgst: 67473, sgst: 67473, igst: 0, total: 884646 });
  assert.equal(home.gst, home.cgst + home.sgst);
});

test('round-off brings the grand total to the nearest whole rupee', () => {
  const up = billTotals({ type: 'po', state: HOME_STATE, items: [row(5, 1999), row(3, 1299), row(5, 2499), row(3, 1500)], roundOff: true });
  assert.equal(up.subtotal, 3088700);
  assert.equal(up.gst, 555966);
  assert.equal(up.roundOff, 34);
  assert.equal(up.grandTotal, 3644700);
  assert.equal(money(up.roundOff), '₹0.34');

  const down = billTotals({ type: 'po', state: HOME_STATE, items: [row(1, 100.25, 0)], roundOff: true });
  assert.equal(down.roundOff, -25);
  assert.equal(down.grandTotal, 10000);
  assert.equal(money(down.roundOff), '-₹0.25');

  const off = billTotals({ type: 'po', state: HOME_STATE, items: [row(1, 100.25, 0)] });
  assert.equal(off.roundOff, 0);
  assert.equal(off.grandTotal, 10025);
});

test('the photo quotation discount comes off before GST', () => {
  const totals = billTotals({ type: 'quotation', state: HOME_STATE, items: [row(5, 1000), row(1, 12000)], discount: 10 });
  assert.equal(totals.subtotal, 1700000);
  assert.equal(totals.discount, 170000);
  assert.equal(totals.taxable, 1530000);
  assert.equal(totals.gst, 275400);
  assert.equal(totals.grandTotal, 1805400);
});

test('a discount is ignored on bills that do not offer one', () => {
  const totals = billTotals({ type: 'invoice', state: HOME_STATE, items: [row(1, 1000)], discount: 10 });
  assert.equal(totals.discount, 0);
  assert.equal(totals.grandTotal, 118000);
});

test('quantities and prices with decimals are rounded to the paisa', () => {
  const totals = billTotals({ type: 'quotation', state: HOME_STATE, items: [row(10.5, 1850.25, 18)] });
  assert.equal(totals.rows[0].amount, 1942763);
  assert.equal(totals.rows[0].gst, 349698);
});

test('rows with no quantity or price count as zero', () => {
  const totals = billTotals({ type: 'quotation', state: HOME_STATE, items: [{ quantity: '', price: '', gst: 18 }, row(2, 100)] });
  assert.equal(totals.rows[0].amount, 0);
  assert.equal(totals.grandTotal, 23600);
});

test('amounts in words use lakh and crore and include paise', () => {
  assert.equal(amountInWords(3765466), 'Rupees thirty-seven thousand six hundred and fifty-four and sixty-six paise only');
  assert.equal(amountInWords(3644600), 'Rupees thirty-six thousand four hundred and forty-six only');
  assert.equal(amountInWords(242077500), 'Rupees twenty-four lakh twenty thousand seven hundred and seventy-five only');
  assert.equal(amountInWords(1500000000), 'Rupees one crore fifty lakh only');
  assert.equal(amountInWords(5), 'Rupees zero and five paise only');
});

test('bill numbers follow the April-to-March financial year', () => {
  assert.equal(financialYear(new Date(2026, 3, 1)), '2026-27');
  assert.equal(financialYear(new Date(2027, 2, 31)), '2026-27');
  assert.equal(financialYear(new Date(2026, 11, 15)), '2026-27');
  assert.equal(financialYear(new Date(2026, 0, 10)), '2025-26');
  assert.equal(defaultNumber('invoice', new Date(2026, 11, 15)), 'INV/2026-27/1');
  assert.equal(defaultNumber('quotation', new Date(2026, 11, 15)), 'Quote/2026-27/1');
  assert.equal(defaultNumber('po', new Date(2026, 11, 15)), 'PO/2026-27/1');
  assert.equal(defaultNumber('delivery', new Date(2026, 11, 15)), 'DN/2026-27/1');
});

test('four bill types, every state code, and JK products with prices from the price list', () => {
  assert.deepEqual(Object.keys(BILL_TYPES), ['quotation', 'invoice', 'po', 'delivery']);
  assert.equal(HOME_STATE, '06');
  assert.equal(STATES.find(([code]) => code === '06')[1], 'Haryana');
  assert.equal(STATES.find(([code]) => code === '07')[1], 'Delhi');
  assert.equal(new Set(STATES.map(([code]) => code)).size, STATES.length);
  const panels = PRODUCTS.find(product => product.id === 'panel-100');
  assert.equal(panels.price, 2250);
  assert.equal(panels.unit, 'm²');
  assert.equal(PRODUCTS.find(product => product.id === 'slab').price, 850);
  assert.equal(PRODUCTS.find(product => product.id === 'machine-3').price, 135000);
  assert.ok(PRODUCTS.every(product => !/enzo/i.test(JSON.stringify(product))));
  // Every product prints with its own fixed photo.
  for (const product of PRODUCTS) assert.ok(existsSync(new URL(`../dist/${product.image.slice(2)}`, import.meta.url)), product.id);
});

const fourRooms = { rooms: Array(4).fill({ length: '30', breadth: '20', height: '10' }), layout: 'connected', thickness: 100, slab: false };
const asItems = rows => rows.map(entry => ({ ...entry, roomKey: entry.key }));

test('rooms give the same rows and total as the customer estimate', () => {
  const quote = quoteRooms(fourRooms);
  const rows = roomItems(quote);
  assert.deepEqual(rows.map(entry => [entry.key, entry.quantity, entry.price, entry.gst]), [['panels', 505, 2250, 18], ['machine-3', 8, 135000, 0]]);
  assert.equal(rows[0].description, 'Panel area after door openings and shared walls');
  assert.equal(rows[1].description, '2 machines for each room');
  const totals = billTotals({ type: 'quotation', state: HOME_STATE, items: asItems(rows) });
  const estimate = quoteInstallation(Array(4).fill({ length: 30, breadth: 20, height: 10 }), 100, 'connected');
  assert.equal(totals.grandTotal, estimate.total * 100);
  assert.equal(totals.grandTotal, 242077500);
});

test('the floor slab adds its own row, and one room reads in the singular', () => {
  const rows = roomItems(quoteRooms({ rooms: [{ length: 10, breadth: 10, height: 8 }], layout: 'connected', thickness: 60, slab: true }));
  assert.deepEqual(rows.map(entry => [entry.key, entry.quantity, entry.price]), [['panels', 38, 1850], ['slab', 10, 850], ['machine-2', 1, 110000]]);
  assert.equal(rows[0].description, 'Panel area after the door opening');
  assert.equal(rows[1].description, 'Floor area of the room');
  const totals = billTotals({ type: 'quotation', state: HOME_STATE, items: asItems(rows) });
  assert.equal(totals.grandTotal, quoteInstallation([{ length: 10, breadth: 10, height: 8 }], 60, 'connected', { slab: true }).total * 100);
});

test('incomplete rooms give no quote and the estimate page message', () => {
  assert.equal(quoteRooms({ ...fourRooms, rooms: [{ length: '30', breadth: '', height: '10' }] }), null);
  assert.equal(roomsProblem({ ...fourRooms, rooms: [{ length: '30', breadth: '', height: '10' }] }), 'Enter positive dimensions for room 1.');
  assert.equal(roomsProblem({ ...fourRooms, rooms: [{ length: 30, breadth: 20, height: 5 }] }), 'Room 1 must fit a door 6 ft high and 3 ft wide.');
  assert.equal(roomsProblem(fourRooms), '');
});

test('extra machines follow the estimate and the price set on the machine row', () => {
  const quote = quoteRooms(fourRooms);
  const items = asItems(roomItems(quote));
  const extras = extraMachines(quote, { perRoom: 1, rooms: [1, 2] }, items);
  assert.deepEqual(extras.items.map(entry => [entry.name, entry.description, entry.quantity, entry.price, entry.gst]),
    [['Extra refrigeration machine, 3 ton', '1 extra in each of 2 rooms', 2, 135000, 0]]);
  const totals = billTotals({ type: 'quotation', state: HOME_STATE, items });
  const figures = extrasTotals(extras, HOME_STATE, totals.grandTotal);
  assert.equal(figures.total, 27000000);
  assert.equal(figures.withExtras, 242077500 + 27000000);

  // The admin lowered the machine price: extras use the new price.
  items[1].price = '125000';
  assert.equal(extraMachines(quote, { perRoom: 2, rooms: [3] }, items).items[0].price, 125000);
  assert.equal(extraMachines(quote, { perRoom: 2, rooms: [3] }, items).items[0].description, '2 extra in room 3');
  assert.equal(extraMachines(quote, { perRoom: 9, rooms: [1] }, items).error, 'Choose 1 to 5 extra machines for each room.');
  assert.equal(extraMachines(quote, { perRoom: 1, rooms: [] }, items).error, 'Tick at least one room.');
});

test('bill numbers carry on within the financial year', () => {
  assert.equal(billNumber('invoice', new Date(2026, 11, 15), 7), 'INV/2026-27/7');
  assert.equal(defaultNumber('po', new Date(2027, 2, 31)), 'PO/2026-27/1');
});
