// The bottom bar's sculpted ornaments (src/ui/barSculpt.ts, slotSculpt.ts): each one that stands on a middle is
// sculpted on it, measured on the forms themselves (from the owner, of a jewel 2 px left of its orb's middle: "can
// you make sure that all decorative elements are centered where they're supposed to be centered ?").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMBLEM, METAL, ORB_FORM, sculptLifeEmblem, sculptOrb, sculptTideEmblem,
} from '../../../src/ui/barSculpt.ts';
import { BLOOD, liquidSurface } from '../../../src/ui/sculpt/glass.ts';
import { fernFrame } from '../../../src/ui/fernFrame.ts';
import { NECK_PIECE, SLOT_FRAME, sculptPiece } from '../../../src/ui/barPieces.ts';
import { mirrored } from '../../../src/ui/sculpt/relief.ts';
import { sculptSlotStrip, stripWide } from '../../../src/ui/slotSculpt.ts';

/** samples a px of the art, and how far off its middle a form may measure (px of the art) */
const FINE = 4;
const NEAR = 0.3;
/** how far either side of an orb's middle its foot's jewel is looked for (the drop's stud, further out, is the
 *  jewel's stone too) */
const JEWEL_REACH = 20;

/** Where `material` lies in `relief` across it (px of the art): its left and right edges and their middle, looked
 *  for between the columns `from` and `to` (the whole relief without). */
function across(relief, material, from = 0, to = relief.w / relief.k) {
  let left = Infinity;
  let right = -Infinity;
  const last = Math.min(relief.w, Math.ceil(to * relief.k));
  for (let y = 0; y < relief.h; y++) {
    for (let x = Math.max(0, Math.floor(from * relief.k)); x < last; x++) {
      const i = y * relief.w + x;
      if (relief.material[i] !== material || relief.cover[i] < 0.5) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
    }
  }
  assert.ok(right > left, `material ${material} is in the relief`);
  return { left: left / relief.k, right: right / relief.k, middle: (left + right) / 2 / relief.k };
}

/** Where `material` lies in `relief` down it (px of the art), between the columns `from` and `to`: its top, its
 *  foot and their middle. */
function down(relief, material, from, to) {
  let top = Infinity;
  let foot = -Infinity;
  for (let y = 0; y < relief.h; y++) {
    for (let x = Math.floor(from * relief.k); x < Math.ceil(to * relief.k); x++) {
      const i = y * relief.w + x;
      if (relief.material[i] !== material || relief.cover[i] < 0.5) continue;
      top = Math.min(top, y);
      foot = Math.max(foot, y + 1);
    }
  }
  assert.ok(foot > top, `material ${material} is between the columns ${from} and ${to}`);
  return { top: top / relief.k, foot: foot / relief.k, middle: (top + foot) / 2 / relief.k };
}

/** `found`'s middle is at `wanted`, within `NEAR`. */
function centred(found, wanted, what) {
  const off = found.middle - wanted;
  assert.ok(Math.abs(off) <= NEAR, `${what} is ${off.toFixed(2)} px off its middle (at ${found.middle.toFixed(2)})`);
}

test('the jewel at an orb\'s foot is on the orb\'s middle', () => {
  const [cx, cy] = [90, 60];
  const orb = sculptOrb(220, 130, FINE, cx, cy, 120);
  centred(across(orb, METAL.jewel, cx - JEWEL_REACH, cx + JEWEL_REACH), cx, 'the jewel');
});

test('the jewel stays on the orb\'s middle in the energy\'s mirrored piece', () => {
  const [cx, cy] = [90, 60];
  const orb = mirrored(sculptOrb(220, 130, FINE, cx, cy, 120));
  const middle = orb.w / orb.k - cx;
  centred(across(orb, METAL.jewel, middle - JEWEL_REACH, middle + JEWEL_REACH), middle, 'the mirrored jewel');
});

test('the canary: a jewel 2 px off its orb\'s middle is caught', () => {
  const orb = sculptOrb(220, 130, FINE, 90, 60, 120);
  const jewel = across(orb, METAL.jewel, 90 - JEWEL_REACH, 90 + JEWEL_REACH);
  assert.throws(() => centred(jewel, 92, 'the jewel'), /off its middle/);
});

test('the fern stem crosses the bronze seat without disappearing on either glass', () => {
  const { w, h, cx, cy } = NECK_PIECE;
  const left = fernFrame(w, h, FINE, cx, cy);
  for (const art of [left, mirrored(left)]) {
    // The stem uses the bright alloy. Between the fork and the foot each
    // column through the seat must still show its ridge, above the bead.
    for (let i = (cx - 56) * FINE; i < (cx - 38) * FINE; i++) {
      const x = art === left ? i : art.w - 1 - i;
      let exposed = false;
      for (let y = (cy + 30) * FINE; y < (cy + 50) * FINE; y++) {
        const at = y * art.w + x;
        if (art.material[at] === METAL.jewel && art.height[at] > 3 * FINE) exposed = true;
      }
      assert.ok(exposed, `branch buried at column ${x}`);
    }
  }
});

test('each emblem is on its glass\'s middle', () => {
  const mid = ORB_FORM.glass;
  centred(across(sculptLifeEmblem(FINE), EMBLEM.raised), mid, 'the health\'s drop');
  centred(across(sculptTideEmblem(FINE), EMBLEM.raised), mid, 'the energy\'s ring and bolt');
});

/** how the slots' frame is laid in these tests (px of the art) */
const STRIP = { pitch: 76, gap: 12, tall: 84 };

/** The stretches of gold and of none along `relief`'s row `y` (px of the art), each with where it starts and how
 *  long it is. */
function stretches(relief, y) {
  const row = Math.floor(y * relief.k) * relief.w;
  const found = [];
  for (let x = 0; x < relief.w; x++) {
    const gold = relief.material[row + x] === METAL.gold && relief.cover[row + x] >= 0.5;
    const last = found[found.length - 1];
    if (last && last.gold === gold) last.long += 1 / relief.k;
    else found.push({ gold, from: x / relief.k, long: 1 / relief.k });
  }
  return found;
}

/** Every length in `lengths` is the first's, within `NEAR`. */
function alike(lengths, what) {
  for (const long of lengths) {
    const off = long - lengths[0];
    assert.ok(Math.abs(off) <= NEAR, `${what}: one is ${long.toFixed(2)} px, the first ${lengths[0].toFixed(2)}`);
  }
}

test('the clasp is centred with a solid waist that flares into both frames', () => {
  const plan = { ...STRIP, gap: 62, book: true };
  const art = sculptSlotStrip([1, 1], plan, FINE);
  const cx = stripWide([1, 1], plan) / 2, cy = plan.tall / 2;
  const seat = stretches(art, cy).find(s => !s.gold && s.from < cx && s.from + s.long > cx);
  assert.ok(seat && seat.long > 24 && seat.long < 28);
  centred({ middle: seat.from + seat.long / 2 }, cx, 'clasp');
  for (const x of [plan.tall, plan.tall + plan.gap - 1]) {
    const shoulder = down(art, METAL.gold, x, x + 1);
    centred(shoulder, cy, 'shoulder');
    assert.ok(shoulder.foot - shoulder.top > 40);
  }
});

test('the combat fitting has fluted sides and a raised central diamond', () => {
  const plan = { ...STRIP, gap: 18 };
  const art = sculptSlotStrip([1, 1], plan, FINE);
  const cx = stripWide([1, 1], plan) / 2, cy = plan.tall / 2;
  const z = (x, y) => art.height[y * FINE * art.w + x * FINE] / FINE;
  assert.ok(z(cx, cy) > z(cx - 3, cy) + 1);
  centred(across(art, METAL.jewel), cx, 'diamond');
  // Sample outside the dark bezel. Look for two crests separated by a
  // channel on each side, independent of the exact curve of the flutes.
  for (const x of [cx - 9, cx + 8.75]) {
    const side = down(art, METAL.gold, x, x + 0.25);
    centred(side, cy, 'combat shoulder');
    assert.ok(side.foot - side.top > 19);
    for (const sign of [-1, 1]) {
      const profile = Array.from({ length: 13 * FINE }, (_, i) => z(x, cy + sign * (2 + i / FINE)));
      const peaks = profile.filter((v, i) => v > profile[i - 1] && v >= profile[i + 1]);
      assert.ok(peaks.length >= 2, 'two ridges on the shoulder');
      assert.ok(Math.max(...profile) - Math.min(...profile) > 1.2, 'recessed channel');
    }
  }
});

test('the cut corners on both sides of the clasp show the world behind them', () => {
  for (const name of ['slots6-1', 'book6-1']) {
    const ratio = 1.28;
    const { w, h, pixels } = sculptPiece(name, ratio);
    const q = w - Math.round(SLOT_FRAME * ratio);
    for (const x of [4, w - 5, q + 4]) for (const y of [4, h - 5]) {
      const alpha = pixels[(y * w + x) * 4 + 3];
      assert.ok(alpha < 100, `${name} at ${x},${y} has alpha ${alpha}`);
    }
  }
});

test('a slot alone has a frame even round it', () => {
  const frame = sculptSlotStrip([1], STRIP, FINE);
  centred(across(frame, METAL.gold), STRIP.tall / 2, 'the slot\'s frame');
});

test('joined slots share one moulding: every opening as wide, a finer divider than the frame\'s side', () => {
  const count = 4;
  const frame = sculptSlotStrip([count], STRIP, FINE);
  const wide = stripWide([count], STRIP);
  // (a row a quarter down: clear of the corners' curve)
  const row = stretches(frame, STRIP.tall / 4);
  const mouldings = row.filter((stretch) => stretch.gold);
  const openings = row.filter((stretch) => !stretch.gold && stretch.from > 0 && stretch.from + stretch.long < wide);
  assert.equal(mouldings.length, count + 1, 'a moulding either end and one between each two slots, no more');
  assert.equal(openings.length, count, 'an opening a slot');
  const [first, last] = [mouldings[0], mouldings.at(-1)];
  alike([first.long, last.long], 'the two outer rails');
  alike(mouldings.slice(1, -1).map(m => m.long), 'the partitions');
  assert.ok(mouldings[1].long < first.long);
  // Read centre to centre, since the outer rails are wider than the partitions.
  const centres = mouldings.map(m => m.from + m.long / 2);
  alike(centres.slice(1).map((x, i) => x - centres[i]), 'the openings');
});

test('both sides of the casting meet the frames with no breaks along either lip', () => {
  for (const book of [false, true]) {
    const plan = { ...STRIP, gap: book ? 62 : 18, book };
    const frame = sculptSlotStrip([2, 1], plan, FINE);
    const start = plan.pitch + plan.tall - 4, end = start + plan.gap + 8;
    const mid = plan.tall / 2;
    for (let x = start; x <= end; x += 1 / FINE) {
      const join = down(frame, METAL.gold, x, x + 1 / FINE);
      centred(join, mid, 'join');
      for (let y = join.top + 0.5; y < join.foot - 0.5; y += 1 / FINE) {
        assert.equal(frame.cover[y * FINE * frame.w + x * FINE], 1, `gap at ${x},${y}`);
      }
    }
    const waist = down(frame, METAL.gold, (start + end) / 2, (start + end) / 2 + 1);
    assert.ok(waist.top > 23 && waist.foot < plan.tall - 23);
  }
});

/** The heights along `relief`'s row `y` between the columns `from` and `to` (px of the art), a sample each. */
function heights(relief, y, from, to) {
  const row = Math.floor(y * relief.k) * relief.w;
  const first = Math.ceil(from * relief.k);
  const count = Math.floor(to * relief.k) - first;
  return Array.from({ length: count }, (_, i) => relief.height[row + first + i] / relief.k);
}

test('the stud shows on neither frame it ties: each side is the same on the stud\'s row as clear of it', () => {
  const frame = sculptSlotStrip([2, 1], STRIP, FINE);
  const gapFrom = STRIP.pitch + STRIP.tall;
  // The fine side rails stand 4 px inside each edge. Read the centre and inner flank.
  const gapTo = gapFrom + STRIP.gap;
  for (const [name, from, to, count, offset] of [
    ['skills', gapFrom - 5, gapFrom - 4, 2, 0], ['potion', gapTo + 4, gapTo + 5, 1, gapTo],
  ]) {
    const alone = sculptSlotStrip([count], STRIP, FINE);
    const joined = heights(frame, STRIP.tall / 2, from, to);
    const clear = heights(alone, STRIP.tall / 2, from - offset, to - offset);
    const worst = Math.max(...joined.map((high, i) => Math.abs(high - clear[i])));
    assert.ok(joined.length >= 4, 'the side is read');
    assert.ok(worst < 0.01, `the join stands ${worst.toFixed(2)} px off the inner edge of ${name}`);
  }
});

test('the liquid\'s top is the same either side of its middle, clear at its corners, lit along its near edge', () => {
  const wide = 96;
  const tall = 20;
  const pixels = liquidSurface(wide, tall, BLOOD);
  const at = (x, y, part) => pixels[(y * wide + x) * 4 + part];
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < wide / 2; x++) {
      for (let part = 0; part < 4; part++) {
        assert.equal(at(x, y, part), at(wide - 1 - x, y, part), `sample ${x},${y} against its mirror`);
      }
    }
  }
  assert.equal(at(0, 0, 3), 0, 'its corner is clear');
  assert.equal(at(wide / 2, tall / 2, 3), 255, 'its middle is whole');
  // (the lip: a row from its near edge against its middle, in the hue's strongest part)
  assert.ok(at(wide / 2, tall - 2, 0) > at(wide / 2, tall / 2, 0), 'its near edge is lit over its middle');
});
