// Who leads a portal group whose fight no server runs (groupLeader.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fittestFirst, msOf, type Fitness } from './groupLeader.ts';

const said = (table: Record<string, Fitness>) => (id: string) => table[id];

test('the party is unchanged where nobody said a measure', () => {
  assert.deepEqual(fittestFirst(['a', 'b', 'c'], said({})), ['a', 'b', 'c']);
});

test('a slow machine never leads where a fit one is in the party', () => {
  const table = { phone: { ms: 90, rtt: 20 }, desk: { ms: 30, rtt: 60 } };
  assert.deepEqual(fittestFirst(['phone', 'desk'], said(table)), ['desk', 'phone']);
});

test('of the fit machines, the nearest the relay leads, the rest kept in order', () => {
  const table = { a: { ms: 30, rtt: 120 }, b: { ms: 40, rtt: 25 }, c: { ms: 35, rtt: 80 }, d: { ms: 200, rtt: 5 } };
  assert.deepEqual(fittestFirst(['a', 'b', 'c', 'd'], said(table)), ['b', 'a', 'c', 'd']);
});

test('round trips within the slack are alike: the first asked of them leads', () => {
  const table = { a: { ms: 30, rtt: 40 }, b: { ms: 30, rtt: 30 } };
  assert.deepEqual(fittestFirst(['a', 'b'], said(table)), ['a', 'b']);
});

test('a member who said nothing is judged after those who did', () => {
  const table = { b: { ms: 50, rtt: null } };
  assert.deepEqual(fittestFirst(['a', 'b'], said(table)), ['b', 'a']);
});

test('a said number is kept only where usable', () => {
  assert.equal(msOf(42), 42);
  for (const bad of [null, undefined, 'x', -1, 0, 1e9, Infinity]) assert.equal(msOf(bad), null);
});
