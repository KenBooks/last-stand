// Who in the village hears a hero's state report (villageReports.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAR_EVERY, NEAR_M, hearersOf, type Listener } from './villageReports.ts';

const at = (id: string, x: number, more: Partial<Listener> = {}): Listener =>
  ({ id, fighting: false, away: false, x, z: 0, ...more });
const ids = (heard: Listener[]) => heard.map((partner) => partner.id);

test('a partner near him in his place hears every report', () => {
  for (let turn = 1; turn <= FAR_EVERY; turn++) assert.deepEqual(ids(hearersOf(turn, 0, 0, [at('near', 10)])), ['near']);
});

test('a partner far away, or in another place, hears one report in FAR_EVERY', () => {
  const partners = [at('far', NEAR_M + 1), at('inside', 5, { away: true })];
  const heard = Array.from({ length: FAR_EVERY * 3 }, (_, turn) => hearersOf(turn + 1, 0, 0, partners).length);
  assert.equal(heard.reduce((sum, count) => sum + count, 0), 3 * partners.length);
});

test('a partner fighting in a portal group hears none, one with no copy yet every one', () => {
  const partners = [at('fighting', 1, { fighting: true }), at('new', 500, { away: null })];
  for (let turn = 0; turn < FAR_EVERY; turn++) assert.deepEqual(ids(hearersOf(turn, 0, 0, partners)), ['new']);
});
