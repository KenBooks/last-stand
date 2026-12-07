// Where a house ends behind its cottage (page/houseBack.ts): a cottage's own back wall, or its wing's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseBack, isWing } from '../page/houseBack.ts';

/** a cottage's depth before its size (m), as the village's */
const DEEP = 4.6;
/** the house of records with its wing (the last cottage), and a smaller cottage with none */
const COTTAGES = [{ size: 1 }, { size: 0.85 }, { size: 0.9, wingOf: 0 }];

test('a cottage with no wing ends at its own back wall', () => {
  assert.equal(houseBack(COTTAGES, 1, DEEP), (DEEP / 2) * 0.85);
});

test('a cottage with a wing ends at the wing\'s back wall', () => {
  assert.equal(houseBack(COTTAGES, 0, DEEP), DEEP / 2 + DEEP * 0.9);
});

test('a wing is told from a cottage', () => {
  assert.equal(isWing(COTTAGES, 2), true);
  assert.equal(isWing(COTTAGES, 0), false);
});
