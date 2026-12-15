import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateInstallation, selectRefrigeration } from '../dist/installation-price.js';

const machinesFor = (length, breadth) => {
  const { tons, count, cost } = selectRefrigeration({ length, breadth });
  return [tons, count, cost];
};

test('rooms up to 200 sq ft get one 2-ton machine at 110000', () => {
  assert.deepEqual(machinesFor(10, 10), [2, 1, 110000]);
  assert.deepEqual(machinesFor(20, 10), [2, 1, 110000]);
});

test('each room gets the cheapest set of machines that covers it', () => {
  assert.deepEqual(machinesFor(30, 20), [3, 2, 270000]); // 6 tons: not three 2-ton at 330000
  assert.deepEqual(machinesFor(40, 20), [3, 3, 405000]); // 8 tons: not four 2-ton at 440000
  assert.deepEqual(machinesFor(50, 8), [5, 1, 220000]); // 4 tons: same price as two 2-ton, so fewer machines
  assert.deepEqual(machinesFor(50, 30), [5, 3, 660000]); // 15 tons: not five 3-ton at 675000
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
