import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateInstallation } from '../dist/installation-price.js';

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
