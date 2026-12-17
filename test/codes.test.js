import test from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABET, newCode, formatCode, normalizeCode } from '../dist/codes.js';

test('a code takes one alphabet letter per random byte', () => {
  const bytes = randomValues => { randomValues.forEach((_, index) => { randomValues[index] = index; }); return randomValues; };
  assert.equal(newCode(bytes), '23456789AB');
  assert.equal(ALPHABET.length, 32);
});

test('real codes are 10 letters with no look-alikes', () => {
  for (let index = 0; index < 1000; index++) assert.match(newCode(), /^[2-9A-HJ-NP-Z]{10}$/);
});

test('codes are shown in groups of four, four and two', () => {
  assert.equal(formatCode('K7QFM2XP9A'), 'K7QF-M2XP-9A');
});

test('typed codes are tidied: case, spaces and hyphens do not matter', () => {
  assert.equal(normalizeCode(' k7qf-m2xp 9a '), 'K7QFM2XP9A');
});

test('short codes, look-alike letters and blanks are refused', () => {
  assert.equal(normalizeCode('K7QF-M2XP-9'), null);
  assert.equal(normalizeCode('K7QF-M2XP-9O'), null);
  assert.equal(normalizeCode(''), null);
});
