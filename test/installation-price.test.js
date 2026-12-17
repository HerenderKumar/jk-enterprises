import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateInstallation, quoteInstallation, selectRefrigeration } from '../dist/installation-price.js';

const machinesFor = (length, breadth, height = 10) => {
  const { tons, count, cost } = selectRefrigeration({ length, breadth, height });
  return [tons, count, cost];
};

test('rooms up to 200 sq ft get one 2-ton machine at 110000', () => {
  assert.deepEqual(machinesFor(10, 10), [2, 1, 110000]);
  assert.deepEqual(machinesFor(20, 10), [2, 1, 110000]);
});

test('each room gets the cheapest set of machines that covers it', () => {
  assert.deepEqual(machinesFor(30, 20), [3, 2, 270000]); // 6 tons: not three 2-ton at 330000
  assert.deepEqual(machinesFor(40, 20), [3, 3, 405000]); // 8 tons: not four 2-ton at 440000
  assert.deepEqual(machinesFor(50, 8), [2, 2, 220000]); // 4 tons: same price as one 5-ton, so the set that matches the need
  assert.deepEqual(machinesFor(50, 30), [5, 3, 660000]); // 15 tons: not five 3-ton at 675000
});

test('rooms up to 10 ft high are sized by floor area alone', () => {
  assert.deepEqual(machinesFor(20, 10, 8), [2, 1, 110000]); // 200 sq ft: 2 tons
  assert.deepEqual(machinesFor(30, 20, 10), [3, 2, 270000]); // 600 sq ft: 6 tons, as in the handwritten quote
});

test('taller rooms need more tonnage in step with their height', () => {
  // 10 × 20 × 20 ft: 200 sq ft of floor, twice a 10 ft room's air: 4 tons, two 2-ton machines.
  assert.deepEqual(machinesFor(20, 10, 20), [2, 2, 220000]);
  assert.deepEqual(machinesFor(30, 20, 15), [3, 3, 405000]); // 9 tons
  assert.deepEqual(machinesFor(20, 10, 12), [3, 1, 135000]); // 2.4 tons
});

test('four-room handwritten quote: 505 square metres and eight 3-ton machines', () => {
  const rooms = Array.from({ length: 4 }, () => ({ length: 30, breadth: 20, height: 10 }));
  assert.equal(Math.round(estimateInstallation(rooms, 60)), 2182415);
});

test('unequal rooms share the overlapping lengthwise panel and round area once', () => {
  const rooms = [
    { length: 30, breadth: 10, height: 8 },
    { length: 50, breadth: 8, height: 10 }
  ];
  // Individual room areas (including door deductions): 922 and 1542 square feet.
  // Shared wall: 30 × 8. Net area: 2224 square feet, billed as 207 square metres.
  assert.equal(Math.round(estimateInstallation(rooms, 80)), 207 * 2478 + 135000 + 220000);
});

test('four separate rooms get four full enclosures and eight machines', () => {
  const rooms = Array(4).fill({ length: 30, breadth: 20, height: 10 });
  // Four enclosures of 1,582 sq ft total 6,328 sq ft, billed as 589 m².
  assert.equal(Math.round(estimateInstallation(rooms, 60, 'separate')), 2365787);
});

test('unequal separate rooms have no shared panel deduction', () => {
  const rooms = [
    { length: 30, breadth: 10, height: 8 },
    { length: 50, breadth: 8, height: 10 }
  ];
  assert.equal(Math.round(estimateInstallation(rooms, 80, 'separate')), 229 * 2478 + 355000);
});

test('a single room costs the same in either layout', () => {
  const room = [{ length: 30, breadth: 20, height: 10 }];
  assert.equal(estimateInstallation(room, 60, 'separate'), estimateInstallation(room, 60, 'connected'));
});

test('100 mm panels are charged at 2250 per square metre', () => {
  const rooms = Array(4).fill({ length: 30, breadth: 20, height: 10 });
  // 505 m² × 2250 × 1.18 GST = 1340775, plus eight 3-ton machines at 135000.
  assert.equal(Math.round(estimateInstallation(rooms, 100)), 2420775);
});

test('150 mm panels are charged at 2850 per square metre', () => {
  const rooms = Array(4).fill({ length: 30, breadth: 20, height: 10 });
  // 505 m² × 2850 × 1.18 GST = 1698315, plus eight 3-ton machines at 135000.
  assert.equal(Math.round(estimateInstallation(rooms, 150)), 2778315);
});

test('the floor slab is ₹850 per m² at any panel thickness, with GST, only when chosen', () => {
  const room = [{ length: 10, breadth: 10, height: 8 }];
  const plain = quoteInstallation(room, 60, 'connected');
  assert.equal(plain.slab, null);
  assert.equal(plain.total, 192954);
  assert.deepEqual(quoteInstallation(room, 60, 'connected', { slab: false }), plain);
  const slab = quoteInstallation(room, 60, 'connected', { slab: true });
  assert.deepEqual(slab.slab, { area: 10, rate: 850, amount: 8500 }); // 100 ft² ÷ 10.76 = 9.3, rounded up
  assert.deepEqual([slab.area, slab.panels], [plain.area, plain.panels]);
  assert.deepEqual([slab.subtotal, slab.gst, slab.total], [188800, 14184, 202984]);
  assert.equal(quoteInstallation(room, 150, 'connected', { slab: true }).slab.amount, 8500);
});

test('shared walls do not reduce the floor slab', () => {
  const rooms = Array(2).fill({ length: 30, breadth: 20, height: 10 });
  const plain = quoteInstallation(rooms, 80, 'connected');
  const slab = quoteInstallation(rooms, 80, 'connected', { slab: true });
  assert.equal(slab.slab.area, 112); // 1,200 ft² ÷ 10.76 = 111.5, rounded up
  assert.equal(slab.total, Math.round((plain.panels + 112 * 850) * 1.18 + 270000 * 2));
});
