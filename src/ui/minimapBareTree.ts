// A bare tree on the minimap seen from above (the crypt's dead trees, `minimapProps.ts`): a few limbs from its trunk,
// each bending and forking into thinner ones three times over, out to twigs a hair wide, and the whole lace of them
// cast as a shadow away from the light, as far as the tree is tall. Six straight limbs round a disc read as logs
// laid in a ring (from the owner: "that doesn't look like a dead tree, it looks like campfire without fire").
import { PROP_LOOK, dome, light, round, solid, tone } from './minimapPropKit';

/** One straight piece of a limb, (`x0`, `z0`) to (`x1`, `z1`) in metres, `w` m thick. */
interface Twig { x0: number; z0: number; x1: number; z1: number; w: number }

/** how thick a limb is at the trunk (m), and how much thinner each fork is than the limb it grows from */
const TRUNK_LIMB = 0.3;
const FORK_THINS = 0.55;
/** how many times a limb forks before its twigs end */
const FORKS = 3;
/** the dead wood's grey-brown (the crypt's `deadWood`), its twigs weathered paler than its limbs */
const DEAD_WOOD = '#5c4c3c';

/** Paints a bare tree round the origin, its twigs reaching `reach` m; `px` is a minimap pixel in metres. */
export function bareTree(c: CanvasRenderingContext2D, reach: number, px: number, rng: () => number): void {
  const twigs = limbsOf(reach, rng);
  const drawn = (w: number): number => Math.max(w, px * 0.55);
  c.save();
  c.lineCap = 'round';
  const fall = reach * 0.6;
  c.strokeStyle = 'rgba(6,5,4,.32)';
  for (const twig of twigs) strokeTwig(c, twig, drawn(twig.w) * 1.15, -light.x * fall, -light.z * fall);
  c.strokeStyle = PROP_LOOK.ink;
  for (const twig of twigs) {
    if (twig.w > px * 0.8) strokeTwig(c, twig, drawn(twig.w) + px * 0.9);
  }
  for (const twig of twigs) {
    c.strokeStyle = tone(DEAD_WOOD, 0.8 + 0.5 * (1 - twig.w / TRUNK_LIMB));
    strokeTwig(c, twig, drawn(twig.w));
  }
  c.strokeStyle = tone(DEAD_WOOD, 1.45, 0.8);
  for (const twig of twigs) {
    const lit = twig.w * 0.25;
    if (twig.w > px * 1.6) strokeTwig(c, twig, twig.w * 0.35, light.x * lit, light.z * lit);
  }
  c.restore();
  solid(c, px, dome(c, DEAD_WOOD, 0.32, 0, 0, 1.5, 0.7), round(0.32));
}

/** A tree's limbs, the thinnest first so the thick ones lie over them. */
function limbsOf(reach: number, rng: () => number): Twig[] {
  const twigs: Twig[] = [];
  const count = 4 + Math.floor(rng() * 2);
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * Math.PI * 2 + rng() * 0.9;
    grow(twigs, rng, { x: 0, z: 0 }, turn, reach * (0.4 + rng() * 0.08), TRUNK_LIMB, FORKS);
  }
  return twigs.sort((a, b) => a.w - b.w);
}

/** A limb from `from` toward `turn`, `long` m, bent once halfway, then two thinner ones forking from its end. */
function grow(twigs: Twig[], rng: () => number, from: { x: number; z: number }, turn: number, long: number, w: number,
  forks: number): void {
  const bent = turn + (rng() - 0.5) * 0.6;
  const middle = { x: from.x + Math.cos(turn) * long * 0.5, z: from.z + Math.sin(turn) * long * 0.5 };
  const end = { x: middle.x + Math.cos(bent) * long * 0.5, z: middle.z + Math.sin(bent) * long * 0.5 };
  twigs.push({ x0: from.x, z0: from.z, x1: middle.x, z1: middle.z, w });
  twigs.push({ x0: middle.x, z0: middle.z, x1: end.x, z1: end.z, w: w * 0.85 });
  if (forks === 0) return;
  const spread = 0.35 + rng() * 0.35;
  for (const side of [-1, 1]) {
    const toward = bent + side * spread * (0.7 + rng() * 0.6);
    grow(twigs, rng, end, toward, long * (0.55 + rng() * 0.15), w * FORK_THINS, forks - 1);
  }
}

/** Strokes one piece of a limb `width` m wide, moved by (`dx`, `dz`). */
function strokeTwig(c: CanvasRenderingContext2D, twig: Twig, width: number, dx = 0, dz = 0): void {
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(twig.x0 + dx, twig.z0 + dz);
  c.lineTo(twig.x1 + dx, twig.z1 + dz);
  c.stroke();
}
