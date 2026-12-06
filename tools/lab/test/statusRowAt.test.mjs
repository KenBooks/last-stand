// Where the status row stands over the bottom bar (src/ui/statusRowAt.ts): over the health's bar while it has the
// room, at the bar's left edge over the orb and the keys where it hasn't, and over the Frenzy's pips where it
// reaches under them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OVER_BAR, OVER_FRENZY, OVER_KEYS, ROW_WIDE, statusPlace } from '../../../src/ui/statusRowAt.ts';

/** the health's side at its full width: its orb's room (80) and its bar (300), less the keys' overlap (3) */
const FULL_SIDE = 377;
/** the health's side as an orb alone: its neck piece (116), less the keys' overlap */
const ORB_SIDE = 113;
/** where the Frenzy's pips begin over keys 505 px wide: five pips (198 px wide), and ten under Unchained (263) */
const PIPS_AT = { five: (505 - 198) / 2, ten: (505 - 263) / 2 };

test('over a full bar the row ends where the keys begin, at the bar\'s height', () => {
  const place = statusPlace({ reach: FULL_SIDE, frenzyAt: Infinity });
  assert.deepEqual(place, { inset: FULL_SIDE - ROW_WIDE, foot: OVER_BAR });
});

test('the Frenzy never moves a row that stands whole over the health\'s side', () => {
  const place = statusPlace({ reach: ROW_WIDE, frenzyAt: 0 });
  assert.deepEqual(place, { inset: 0, foot: OVER_BAR });
});

test('over an orb alone the row starts at the bar\'s left edge, clear of the orb and the keys', () => {
  const place = statusPlace({ reach: ORB_SIDE, frenzyAt: Infinity });
  assert.deepEqual(place, { inset: 0, foot: OVER_KEYS });
});

test('over an orb alone five pips of Frenzy stand clear of the row beside them', () => {
  assert.equal(statusPlace({ reach: ORB_SIDE, frenzyAt: PIPS_AT.five }).foot, OVER_KEYS);
});

test('over an orb alone Unchained\'s ten pips reach the row, which stands over them', () => {
  assert.equal(statusPlace({ reach: ORB_SIDE, frenzyAt: PIPS_AT.ten }).foot, OVER_KEYS + OVER_FRENZY);
});

test('over the keys alone the row stands over the Frenzy\'s pips, and at the keys\' height without them', () => {
  assert.equal(statusPlace({ reach: 0, frenzyAt: PIPS_AT.five }).foot, OVER_KEYS + OVER_FRENZY);
  assert.equal(statusPlace({ reach: 0, frenzyAt: Infinity }).foot, OVER_KEYS);
});
