// The bottom bar's sculpted ornaments (src/ui/barSculpt.ts, traySculpt.ts): each one that stands on a middle is
// sculpted on it, measured on the forms themselves (from the owner, of a jewel 2 px left of its orb's middle: "can
// you make sure that all decorative elements are centered where they're supposed to be centered ?").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMBLEM, METAL, ORB_FORM, sculptLifeEmblem, sculptOrb, sculptTideEmblem,
} from '../../../src/ui/barSculpt.ts';
import { BLOOD, liquidSurface } from '../../../src/ui/sculpt/glass.ts';
import { mirrored } from '../../../src/ui/sculpt/relief.ts';
import {
  sculptSlotFrame, sculptTrayCrest, sculptTrayJewel,
} from '../../../src/ui/traySculpt.ts';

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

test('each emblem is on its glass\'s middle', () => {
  const mid = ORB_FORM.glass;
  centred(across(sculptLifeEmblem(FINE), EMBLEM.raised), mid, 'the health\'s drop');
  centred(across(sculptTideEmblem(FINE), EMBLEM.raised), mid, 'the energy\'s ring and bolt');
});

test('the tray\'s crest lies evenly either side of its stud, and its jewel on its point', () => {
  const crest = sculptTrayCrest(72, 20, FINE, 36, 10);
  centred(across(crest, METAL.jewel), 36, 'the crest\'s stud');
  centred(across(crest, METAL.gold), 36, 'the crest\'s leaves');
  centred(across(sculptTrayJewel(20, 24, FINE, 10, 10), METAL.jewel), 10, 'the tray\'s jewel');
});

test('a slot\'s frame is even round its slot', () => {
  const size = 84;
  centred(across(sculptSlotFrame(size, FINE), METAL.gold), size / 2, 'the slot\'s frame');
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
