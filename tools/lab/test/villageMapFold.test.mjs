// How the village's map unfolds (src/ui/villageMapFold.ts). Before the eyes: a packet a leaf wide and half the
// sheet tall brought up, the half behind it dropped, its leaves drawn out in turn, till it lies flat. In the hero's
// hands: a closed concertina the whole sheet tall brought up leant back and drawn apart by its two ends, nothing of
// it moving that a hand doesn't move.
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
/** in his hands: the most the closed concertina leans back, its top away (rad) */
const LEANT_MOST = 0.7;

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

test('put away in his hands it is a folded concertina the whole sheet tall, leant back', () => {
  const fold = leavesAt(0, true);
  const [first] = fold.turns;
  assert.ok(first > 0.8 && first < QUARTER, `each leaf turned well over, short of edge on: ${first}`);
  assert.deepEqual(fold.turns, [first, -first, first, -first]);
  assert.ok(fold.opened.every((share) => share > 0.3 && share < 0.5), 'under half of each leaf shows');
  assert.ok(fold.lean > 0.2 && fold.lean <= LEANT_MOST, `leant ${fold.lean}`);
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

test('in his hands nothing of it moves that a hand does not move: the fold across it open from first to last', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    assert.equal(fold.flap, 0, `the lower half turned at ${open}`);
    assert.equal(fold.raised, 1, `the sheet below where its whole height lies at ${open}`);
    assert.equal(fold.settled, 0, `settling out of his hands at ${open}`);
  }
});

test('in his hands it comes upright as it is drawn apart, and no sooner', () => {
  const leans = over(true, (fold) => fold.lean);
  assert.ok(oneWay(leans, false), 'only ever more upright');
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    const closed = fold.turns[0] / leavesAt(0, true).turns[0];
    assert.ok(Math.abs(fold.lean - closed * leavesAt(0, true).lean) < 1e-12, `at ${open}: leant ${fold.lean}`);
  }
});

test('in his hands it is drawn apart as it comes up: begun most of the way up, and still going once it is up', () => {
  let apartAsItRose = false;
  for (const open of MOMENTS) {
    const fold = leavesAt(open, true);
    const drawn = fold.turns[0] < leavesAt(0, true).turns[0];
    if (drawn) assert.ok(fold.lifted > 0.6, `at ${open}: up ${fold.lifted}`);
    if (drawn && fold.lifted < 1) apartAsItRose = true;
  }
  assert.ok(apartAsItRose, 'never drawn apart while it rose: a lift, then an opening');
});

test('in his hands the pull never snaps: no twentieth of the way opens a sixth of the fold', () => {
  const turns = over(true, (fold) => fold.turns[0]);
  const closed = turns[0];
  for (let i = 10; i < turns.length; i++) {
    assert.ok(turns[i - 10] - turns[i] < closed / 6, `at ${MOMENTS[i]}: ${turns[i - 10] - turns[i]}`);
  }
});

test('before the eyes it is raised to where it will lie as the half behind drops', () => {
  for (const open of MOMENTS) {
    const fold = leavesAt(open, false);
    assert.ok(fold.raised >= 0 && fold.raised <= 1, `raised ${fold.raised} at ${open}`);
    if (fold.flap === 0) assert.equal(fold.raised, 1, `still rising with the half hanging at ${open}`);
  }
  assert.ok(oneWay(over(false, (fold) => fold.raised), true), 'only ever up');
});

test('it only ever opens', () => {
  for (const inHands of WAYS) {
    assert.ok(oneWay(over(inHands, (fold) => fold.lifted), true), `${named(inHands)}: lifted`);
    assert.ok(oneWay(over(inHands, (fold) => fold.flap), false), `${named(inHands)}: the half behind`);
    assert.ok(oneWay(over(inHands, (fold) => fold.lean), false), `${named(inHands)}: its lean`);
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
