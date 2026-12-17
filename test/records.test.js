import test from 'node:test';
import assert from 'node:assert/strict';
import { ORDER_STEPS, orderSteps, estimateRecord, billRecord, restorePhotos, summary } from '../dist/records.js';
import { quoteInstallation } from '../dist/installation-price.js';
import { quoteExtras } from '../dist/extra-machines.js';
import { billTotals, HOME_STATE } from '../dist/bill-maths.js';

const fourRooms = quoteInstallation(Array(4).fill({ length: 30, breadth: 20, height: 10 }), 100, 'connected');
const customer = { name: 'Rakesh', phone: '98123 45678', business: '', city: 'Sonepat' };
const now = new Date('2026-12-15T10:30:00Z');
const hasNestedArray = value => Array.isArray(value)
  ? value.some(entry => Array.isArray(entry) || hasNestedArray(entry))
  : value !== null && typeof value === 'object' && Object.values(value).some(hasNestedArray);

test('order steps start after the quotation is sent', () => {
  assert.equal(ORDER_STEPS[0][0], 'sent');
  const sent = orderSteps('sent');
  assert.equal(sent.length, 4);
  assert.ok(sent.every(step => !step.done && !step.current));
});

test('a dispatched order has two steps done and dispatch as the current one', () => {
  assert.deepEqual(orderSteps('dispatched'), [
    { label: 'Order confirmed', done: true, current: false },
    { label: 'Material dispatched', done: true, current: true },
    { label: 'Installation', done: false, current: false },
    { label: 'Completed', done: false, current: false }
  ]);
});

test('a completed order has every step done and the last one current', () => {
  const steps = orderSteps('completed');
  assert.ok(steps.every(step => step.done));
  assert.equal(steps.at(-1).current, true);
});

test('an estimate-page quotation is saved as a snapshot, in paise, with a lower-case email', () => {
  const record = estimateRecord({ quote: fourRooms, extras: null, customer, now, number: 'Q-1', email: 'Rakesh@Gmail.com' });
  assert.equal(record.source, 'estimate');
  assert.equal(record.status, 'sent');
  assert.equal(record.customerEmail, 'rakesh@gmail.com');
  assert.equal(record.grandTotal, 242077500);
  assert.equal(record.extrasTotal, 0);
  assert.equal(record.number, 'Q-1');
  assert.equal(record.snapshot.kind, 'estimate');
  assert.equal(record.snapshot.madeAt, now.toISOString());
  assert.deepEqual(record, JSON.parse(JSON.stringify(record)));
  assert.equal(hasNestedArray(record), false);
});

test('a signed-out quotation has a blank email', () => {
  assert.equal(estimateRecord({ quote: fourRooms, extras: null, customer, now, number: 'Q-1', email: '' }).customerEmail, '');
});

test('extra machines are saved with their own total', () => {
  const extras = quoteExtras(fourRooms, { perRoom: 1, rooms: [1, 2] });
  const record = estimateRecord({ quote: fourRooms, extras, customer, now, number: 'Q-1', email: '' });
  assert.equal(record.extrasTotal, 27000000);
  assert.equal(record.snapshot.extras.total, 270000);
});

const item = (preset, extra = {}) => ({ preset, name: `Item ${preset}`, quantity: '1', price: '100', gst: 18, image: preset ? 'data:image/jpeg;base64,AAAA' : '', ...extra });
const quotationBill = {
  type: 'quotation', number: 'Quote/2026-27/1', date: '2026-12-15', state: HOME_STATE,
  party: { name: 'Shree Ram', phone: '98123 45678', email: 'A@B.com', state: HOME_STATE },
  items: [item('door'), item('', { name: 'Custom work' })]
};

test('an admin quotation goes to quotations without its photo data', () => {
  const copy = structuredClone(quotationBill);
  const { collection, data } = billRecord(quotationBill, billTotals(quotationBill));
  assert.equal(collection, 'quotations');
  assert.equal(data.source, 'admin');
  assert.equal(data.status, 'sent');
  assert.equal(data.customerEmail, 'a@b.com');
  assert.equal(data.number, 'Quote/2026-27/1');
  assert.equal(data.snapshot.kind, 'bill');
  assert.equal(data.snapshot.bill.items[0].image, undefined);
  assert.equal(data.snapshot.bill.items[0].preset, 'door');
  assert.deepEqual(quotationBill, copy);
});

test('a tax invoice goes to bills and has no customer email', () => {
  const invoice = { ...quotationBill, type: 'invoice', number: 'INV/2026-27/1' };
  const { collection, data } = billRecord(invoice, billTotals(invoice));
  assert.equal(collection, 'bills');
  assert.equal(data.type, 'invoice');
  assert.equal('customerEmail' in data, false);
});

test('photos come back from the product presets; custom items stay without', async () => {
  const { data } = billRecord(quotationBill, billTotals(quotationBill));
  const bill = await restorePhotos(data.snapshot.bill, async preset => `photo:${preset}`);
  assert.equal(bill.items[0].image, 'photo:door');
  assert.equal(bill.items[1].image, undefined);
});

test('summaries say rooms and panels, or the first items', () => {
  const four = estimateRecord({ quote: fourRooms, extras: null, customer, now, number: 'Q-1', email: '' });
  assert.equal(summary(four), '4 rooms · 100 mm panels');
  const one = estimateRecord({ quote: quoteInstallation([{ length: 10, breadth: 10, height: 8 }], 60, 'connected'), extras: null, customer, now, number: 'Q-2', email: '' });
  assert.equal(summary(one), '1 room · 60 mm panels');
  const two = billRecord(quotationBill, billTotals(quotationBill)).data;
  assert.equal(summary(two), 'Item door, Custom work');
  const many = { ...quotationBill, items: [item('door'), item('slab'), item('evaporator'), item('control-panel')] };
  assert.equal(summary(billRecord(many, billTotals(many)).data), 'Item door, Item slab and 2 more');
});
