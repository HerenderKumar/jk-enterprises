import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteInstallation } from '../dist/installation-price.js';
import { quoteExtras, sameSize, machineLines, extrasLine } from '../dist/extra-machines.js';

const eight = quoteInstallation(Array(8).fill({ length: 15, breadth: 10, height: 10 }), 60, 'separate');
const mixed = quoteInstallation([{ length: 30, breadth: 10, height: 8 }, { length: 50, breadth: 8, height: 10 }], 80, 'separate');
const big = quoteInstallation([{ length: 30, breadth: 20, height: 10 }], 60);
const shape = extras => extras.machines.map(({ tons, count, price, cost, rooms }) => [tons, count, price, cost, rooms]);

test('extra machines match each room and cost the same, with no GST', () => {
  const all = quoteExtras(eight, { perRoom: 1, rooms: [1, 2, 3, 4, 5, 6, 7, 8] });
  assert.deepEqual(shape(all), [[2, 8, 110000, 880000, [1, 2, 3, 4, 5, 6, 7, 8]]]);
  assert.equal(all.total, 880000);
  assert.equal(all.grandTotal, eight.total + 880000);
  assert.equal(all.grandTotal, 2786010);
  const both = quoteExtras(mixed, { perRoom: 2, rooms: [2, 1] });
  assert.deepEqual(shape(both), [[2, 2, 110000, 220000, [2]], [3, 2, 135000, 270000, [1]]]);
  assert.deepEqual(both.rooms, [1, 2]);
  assert.equal(both.total, 490000);
});

test('one extra in a room that already has two machines adds one machine', () => {
  assert.deepEqual(shape(quoteExtras(big, { perRoom: 1, rooms: [1] })), [[3, 1, 135000, 135000, [1]]]);
});

test('extras never change the main quote', () => {
  const before = structuredClone(mixed);
  quoteExtras(mixed, { perRoom: 5, rooms: [1, 2] });
  assert.deepEqual(mixed, before);
});

test('bad choices are refused with a message the customer can act on', () => {
  for (const perRoom of [0, 6, 1.5, NaN]) assert.throws(() => quoteExtras(eight, { perRoom, rooms: [1] }), /Choose 1 to 5 extra machines for each room\./);
  assert.throws(() => quoteExtras(eight, { perRoom: 1, rooms: [] }), /Tick at least one room\./);
  for (const rooms of [[9], [0], [1, 1]]) assert.throws(() => quoteExtras(eight, { perRoom: 1, rooms }), /Choose rooms from 1 to 8\./);
});

test("the page lists each room's machines and the extras in one line", () => {
  assert.deepEqual(machineLines(eight), ['Rooms 1–8: 1 × 2 ton each']);
  assert.deepEqual(machineLines(big), ['Room 1: 2 × 3 ton']);
  assert.deepEqual(machineLines(mixed), ['Room 1: 1 × 3 ton', 'Room 2: 2 × 2 ton']);
  assert.equal(extrasLine(quoteExtras(eight, { perRoom: 1, rooms: [1, 2, 3, 4, 5, 6, 7, 8] })), 'Extra machines: 8 × 2 ton = ₹8,80,000');
  assert.equal(extrasLine(quoteExtras(mixed, { perRoom: 2, rooms: [1, 2] })), 'Extra machines: 2 × 2 ton + 2 × 3 ton = ₹4,90,000');
  assert.equal(sameSize(eight), true);
  assert.equal(sameSize(mixed), false);
});
