// The Brass Hand Bell (data/decor.ts): a hand bell as a founder casts one, its profile a bell's (a thick lip, the sound
// bow swelling just over it, the waist drawing in straight and the shoulder rounding over to a flat crown), two fine
// lines turned at the sound bow and the shoulder, a brass ferrule and a black turned handle (a slim neck, a grip, a
// knob), standing on its lip on a low turned walnut block. Its brass satin, as the fine work's: polished, it bloomed
// whole by the hearth.
// (a stepped cone banded five times under a lumpy handle read as a jelly mould: from play, Kenneth's "needs improving")
import { relief } from '../decorRelief';
import type { Node } from '../../engine/api/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the bell's lip radius and height (m) */
const BELL = { r: 0.062, high: 0.098 };
/** its profile, as shares of its lip radius and height, from the lip's inside edge up the outside to the crown */
const PROFILE: readonly (readonly [number, number])[] = [
  [0.9, 0], [1, 0], [1.005, 0.035], [0.965, 0.085], [0.88, 0.15], [0.79, 0.25], [0.72, 0.38], [0.675, 0.52], [0.655, 0.66],
  [0.635, 0.77], [0.585, 0.87], [0.47, 0.95], [0.3, 0.99], [0, 1],
];
/** the block's height (m), and how far the lip sits down in it (no lip face lying on its top) */
const BLOCK = 0.018;
const SEAT = 0.001;

/** The bell's radius a share `y` of the way up it (m), read off `PROFILE`. */
function radiusAt(y: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i];
    if (y <= y1 && y1 > y0) return BELL.r * (r0 + ((r1 - r0) * (y - y0)) / (y1 - y0));
  }
  return 0;
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const brass = satinMetals().brass;
  // (the block: a low walnut round, its edge moulded)
  part(g, turned([[0, 0], [0.078, 0], [0.08, 0.005], [0.077, 0.01], [0.075, 0.015], [0.071, BLOCK], [0, BLOCK]], 40), F.walnut);
  // (the bell, on its lip, two lines turned in it)
  const foot = BLOCK - SEAT;
  part(g, turned(PROFILE.map(([r, y]) => [r * BELL.r, y * BELL.high]), 44), brass, [0, foot, 0]);
  for (const y of [0.11, 0.8]) ring(g, radiusAt(y) - 0.0003, 0.0011, brass, [0, foot + y * BELL.high, 0], [0, 0], 44);
  // (the ferrule: a brass collar on the crown, a bead at its top)
  const crown = foot + BELL.high;
  part(g, turned([[0.0165, -0.002], [0.017, 0.004], [0.0135, 0.01], [0.0125, 0.016], [0.0155, 0.019], [0.0115, 0.024],
    [0, 0.024]], 24), brass, [0, crown, 0]);
  // (the handle: ebony, a slim neck swelling to a grip, a waist and a round knob)
  part(g, turned([[0.0095, 0], [0.0105, 0.004], [0.0082, 0.012], [0.0088, 0.03], [0.012, 0.05], [0.0128, 0.064], [0.0108, 0.077],
    [0.0094, 0.083], [0.0138, 0.092], [0.0158, 0.1], [0.0142, 0.108], [0.0085, 0.1135], [0, 0.115]], 24), F.ebony,
  [0, crown + 0.022, 0]);

  // A cloisonné skirt, trefoil tracery and a loose hanging loop through the grip.
  const chase = relief(g);
  chase.hoop(F.cobalt, [0, 70, 0], 41.5, 3, true);
  chase.around(10, 42, 68, petal => {
    petal.wire(F.gold, 1.6, [-13, -3, -1], [0, 21, -2], [13, -3, -1], [0, -23, 6], [-13, -3, -1]);
    petal.leaf(F.cobalt, [0, 0, 1], 8, 16, 3.5);
    petal.bead(F.pearl, [0, 0, 4], 3.4);
  });
  chase.hoop(brass, [0, 219, 0], 10, 2, true);
  chase.hoop(brass, [0, 150, 0], 8.6, 1.6, true);
  chase.hoop(brass, [0, 261, 0], 13, 2.5);
  chase.bead(F.turquoise, [0, 237, 14], 5, 6, 3);

  // The bow is tied round the ferrule. Two tails sweep away from the enamel apron.
  const knot = relief(g, [0, 133, 12]);
  for (const s of [-1, 1]) {
    const loop = knot.hoop(F.velvetRed, [s * 23, 9, 0], 14, 4.2);
    loop.scale.set(1.57, 0.78, 0.65);
    loop.rotation.z = s * 0.35;
    knot.scroll(F.velvetRed, 5, [0, 0, 0], [s * 23, -7, 9], [s * 33, -25, 18], [s * 42, -41, 19]);
    knot.leaf(brass, [s * 42, -42, 19], 6, 7, 4);
  }
  knot.bead(F.velvetRed, [0, 0, 1], 10, 9, 7);
  knot.bead(F.pearl, [0, 0, 8], 5);
  chase.around(8, 0, 0, grip => {
    grip.scroll(brass, 1.1, [-4, 154, 7], [0, 179, 11], [4, 200, 12], [0, 218, 10]);
  });
  chase.hoop(F.cobalt, [0, 24, 0], 61, 2, true);
  chase.hoop(brass, [0, 6, 0], 80, 1.6, true);
}
