// How the village's map unfolds (src/ui/villageMapFold.ts). Before the eyes: a packet a leaf wide and half the
// sheet tall brought up, the half behind it dropped, its leaves drawn out in turn, till it lies flat. In the hero's
// hands: a closed concertina drawn apart by its two ends and raised, its top tipped away, and the half folded flat
// behind it falling open under its own weight, a little past hanging and back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOLDS, leavesAt } from '../../../src/ui/villageMapFold.ts';

const QUARTER = Math.PI / 2;
/** the shares of the way open the unfolding is read at */
const MOMENTS = Array.from({ length: 201 }, (_, i) => i / 200);
/** both ways it unfolds: before the eyes, and in his hands */
const WAYS = [false, true];
/** how far a leaf may still be turned, and the sheet leant, as it settles into the flat sheet's place (rad) */
const SETTLES_WITHIN = 0.05;
/** in his hands: the most the sheet's top is tipped away to start the half behind it falling, and the furthest that
 *  half swings past hanging (rad) */
const TIPPED_MOST = 0.3;
const SWINGS_PAST_MOST = 0.3;

/** The name of a way of unfolding, for a failure's message. */
const named = (inHands) => (inHands ? 'in his hands' : 'before the eyes');

/** Every value `read` gives over the unfolding, a moment after a moment. */
function over(inHands, read) {
  return MOMENTS.map((open) => read(leavesAt(open, inHands)));
}

/** Whether `values` never go down (`rising`) or never up. */
function oneWay(values, rising) {
  return values.every((value, i) => i === 0 || (rising ? value >= values[i - 1] : value <= values[i - 1]));
}

test('put away before the eyes it is a packet: one leaf out, the rest and the half behind edge on', () => {
  const fold = leavesAt(0, false);
  assert.deepEqual(fold.opened, [1, 0, 0, 0]);
  assert.deepEqual(fold.turns, [0, QUARTER, QUARTER, QUARTER]);
  assert.equal(fold.flap, QUARTER);
  assert.equal(fold.lifted, 0);
  assert.equal(fold.settled, 0);
});

test('put away in his hands it is a folded concertina, the half behind flat against its back', () => {
  const fold = leavesAt(0, true);
  const [first] = fold.turns;
  assert.ok(first > 0.8 && first < QUARTER, `each leaf turned well over, short of edge on: ${first}`);
  assert.deepEqual(fold.turns, [first, -first, first, -first]);
  assert.ok(fold.opened.every((share) => share > 0.3 && share < 0.65), 'about half of each leaf shows');
  assert.equal(fold.flap, Math.PI);
  assert.equal(fold.lifted, 0);
  assert.equal(fold.stowed, 0);
});

test('in his hands every fold opens at once: the leaves turned as far as each other, one way and the other', () => {
  for (const open of MOMENTS) {
    const { turns } = leavesAt(open, true);
    for (let column = 1; column < FOLDS.across; column++) {
      assert.ok(Math.abs(turns[column] + turns[column - 1]) < 1e-12, `at ${open}: leaf ${column}`);
    }
  }
});

test('open it lies flat: every leaf out, nothing turned or leant', () => {
  for (const inHands of WAYS) {
    const fold = leavesAt(1, inHands);
    assert.deepEqual(fold.opened, Array(FOLDS.across).fill(1), named(inHands));
    assert.deepEqual(fold.turns, Array(FOLDS.across).fill(0), named(inHands));
    assert.equal(fold.flap, 0, named(inHands));
    assert.equal(fold.lean, 0, named(inHands));
    assert.equal(fold.lifted, 1, named(inHands));
  }
});

test('before the eyes it leans back as it comes up, and settles into the flat sheet', () => {
  assert.ok(leavesAt(0, false).lean > 0.3);
  assert.equal(leavesAt(1, false).settled, 1);
});

test('in his hands it never settles, and its top is tipped away once, with every leaf all but flat', () => {
  assert.equal(leavesAt(0, true).lean, 0);
  const leans = over(true, (fold) => fold.lean);
  const most = Math.max(...leans);
  assert.ok(most > 0.1 && most <= TIPPED_MOST, `tipped ${most}`);
  const turns = leans.indexOf(most);
  assert.ok(oneWay(leans.slice(0, turns + 1), true) && oneWay(leans.slice(turns), false), 'away once and back');
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    if (fold.lean > 0.1) assert.ok(Math.abs(fold.turns[0]) < 0.2, `tipped with a leaf turned at ${open}`);
  }
  assert.ok(over(true, (fold) => fold.settled).every((settled) => settled === 0));
});

test('in his hands the half behind falls only once its top is tipped away: nothing lifts it', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    assert.ok(fold.flap <= Math.PI, `turned up past the sheet's back at ${open}`);
    if (fold.flap < Math.PI - 0.01 && fold.flap > Math.PI / 2) {
      assert.ok(fold.lean > 0.02, `falling off an upright sheet at ${open}: leant ${fold.lean}`);
    }
  }
});

test('in his hands the half behind falls, swings a little past hanging, once, and comes to rest', () => {
  const flaps = over(true, (fold) => fold.flap);
  const lowest = Math.min(...flaps);
  assert.ok(lowest < -0.02 && lowest > -SWINGS_PAST_MOST, `swung ${lowest} past hanging`);
  const turns = flaps.indexOf(lowest);
  assert.ok(oneWay(flaps.slice(0, turns + 1), false), 'it falls without stopping');
  assert.ok(oneWay(flaps.slice(turns), true), 'and comes back to rest once');
  assert.ok(flaps.slice(turns).every((flap) => flap <= 0), 'never back up behind the sheet');
});

test('it is raised to where it will lie before the half behind drops', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    assert.ok(fold.raised >= 0 && fold.raised <= 1, `raised ${fold.raised} at ${open}`);
    if (fold.flap < Math.PI / 2) assert.equal(fold.raised, 1, `still rising with the half hanging at ${open}`);
  }
  assert.ok(oneWay(over(true, (fold) => fold.raised), true), 'only ever up');
  assert.equal(leavesAt(1, false).raised, 1);
});

test('it only ever opens', () => {
  for (const inHands of WAYS) {
    assert.ok(oneWay(over(inHands, (fold) => fold.lifted), true), `${named(inHands)}: lifted`);
    if (!inHands) assert.ok(oneWay(over(inHands, (fold) => fold.flap), false), 'the half behind');
    if (!inHands) assert.ok(oneWay(over(inHands, (fold) => fold.lean), false), 'its lean');
    assert.ok(oneWay(over(inHands, (fold) => fold.settled), true), `${named(inHands)}: settling`);
    assert.ok(oneWay(over(inHands, (fold) => fold.stowed), true), `${named(inHands)}: his hands`);
    for (let column = 0; column < FOLDS.across; column++) {
      assert.ok(oneWay(over(inHands, (fold) => fold.opened[column]), true), `${named(inHands)}: leaf ${column}`);
    }
  }
});

test('its leaves are drawn out in turn, each no further out than the one before it', () => {
  for (const inHands of WAYS) {
    for (const open of MOMENTS) {
      const { opened } = leavesAt(open, inHands);
      for (let column = 1; column < FOLDS.across; column++) {
        assert.ok(opened[column] <= opened[column - 1], `${named(inHands)} at ${open}: leaf ${column}`);
      }
    }
  }
});

test('before the eyes the half behind lies flat before a leaf is drawn out', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, false);
    if (fold.opened[1] > 0) assert.equal(fold.flap, 0, `at ${open}`);
  }
});

test('in his hands the half behind stays flat against its back till the sheet is drawn out all but flat', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    if (fold.flap > Math.PI - 0.01) continue;
    assert.ok(Math.abs(fold.turns[0]) < SETTLES_WITHIN, `at ${open}: a leaf still turned ${fold.turns[0]}`);
  }
});

test('his hands have gone down for it before the packet comes up', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    if (fold.lifted > 0) assert.ok(fold.stowed > 0.9, `at ${open}: ${fold.stowed}`);
  }
});

test('the flat sheet takes its place only once it lies all but flat on the screen', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, false);
    if (fold.settled === 0) continue;
    assert.ok(Math.max(...fold.turns) < SETTLES_WITHIN, `a leaf still turned at ${open}`);
    assert.ok(fold.lean < SETTLES_WITHIN, `still leant at ${open}`);
    assert.equal(fold.flap, 0, `the half behind still turned at ${open}`);
  }
});
