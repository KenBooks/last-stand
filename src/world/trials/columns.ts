// The same cut of stone at the Sunken Stair and down in the Deep. All the carving, wear and relief share
// the local masonry's material. The small shrine posts use four flutes and a simpler foot.
import { floats, Geometry } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { TAU } from '../../util';
import { creased } from './boulders';

type Cut = 'whole' | 'broken' | 'drum' | 'post' | 'postDrum';

/** A length of column along +Y, rooted at zero. Each flute has a narrow ridge and a recessed floor.
 *  The break and bevel share the same chipped contour so the crown is sealed from every camera angle. */
export function trialColumn(radius: number, height: number, seed: number, cut: Cut, fall = 0): Geometry {
  const drum = cut === 'drum' || cut === 'postDrum', post = cut === 'post' || cut === 'postDrum';
  const whole = cut === 'whole';
  const sides = post ? 16 : 32, r = radius, h = height;
  const pos: number[] = [], uv: number[] = [], tint: number[] = [], index: number[] = [];
  const depth = Math.min(fall, h * 0.48);
  const phase = (seed * 1.73) % TAU, wear = Math.min(r, h / 3);
  const chips = Array.from({ length: sides }, (_, i) => {
    const a = TAU * i / sides;
    const x = Math.sin(a), z = Math.cos(a);
    const bite = valueNoise3(x * 3, z * 3, seed, 413);
    // One broad sloping fracture, a missing wedge and small chips along the rim.
    const split = 0.4 - 0.27 * Math.cos(a + phase) + 0.32 * Math.max(0, Math.cos(3 * a - phase)) ** 5;
    const top = h - depth * Math.min(0.89, split + 0.3 * (bite - 0.4));
    return { x, z, top, bite, groove: i % 4 === 1 || i % 4 === 2 };
  });

  // UVs use distance on the stone. Keep the last point of each ring separate for the wrap.
  let previous = -1;
  function ring(y: number, scale: number, shade: number, flute = 0, breakAt = false) {
    const start = pos.length / 3;
    for (let i = 0; i <= sides; i++) {
      const { x, z, top, groove, bite } = chips[i % sides];
      const at = breakAt ? top + y : y;
      const pit = valueNoise3(x * 2, at * 3, z * 2, seed);
      const run = groove ? flute : 0;
      const chip = breakAt ? bite * 0.085 + 0.13 * Math.max(0, (bite - 0.58) / 0.42) ** 2 : 0;
      const radial = r * (scale - run * 0.115 - chip - 0.027 * pit);
      pos.push(x * radial, at, z * radial);
      uv.push(TAU * r * i / sides + phase, at + phase);
      const k = shade * (0.78 + 0.28 * pit + 0.12 * bite) * (1 - 0.55 * run);
      tint.push(k, k * 1.025, k * 1.055);
      if (previous >= 0 && i) {
        const a = previous + i, b = start + i;
        index.push(a - 1, a, b, a - 1, b, b - 1);
      }
    }
    previous = start;
  }

  // Planar UVs on the breaks, with a darker core where the stone split below the rim.
  function cap(start: number, top: boolean) {
    const middle = pos.length / 3, y = top ? h - depth * 0.51 : 0;
    pos.push(0, y, 0);
    uv.push(phase, phase);
    tint.push(0.38, 0.39, 0.41);
    for (let i = 0; i < sides; i++) {
      const x = pos[(start + i) * 3], z = pos[(start + i) * 3 + 2];
      pos.push(x, pos[(start + i) * 3 + 1], z);
      uv.push(phase + x, phase + z);
      const shade = 0.5 + 0.38 * chips[i].bite;
      tint.push(shade, shade, shade * 0.98);
      const a = middle + 1 + i, b = middle + 1 + (i + 1) % sides;
      if (top) index.push(middle, a, b);
      else index.push(middle, b, a);
    }
  }

  // Broken drums have the same channels on their sides, and a worn bedding face visible at the low end.
  if (drum) {
    ring(0, 0.86, 0.6);
    ring(0.12 * wear, 1, 0.83);
    if (!post) ring(0.24 * wear, 1, 0.44);
    ring(0.42 * wear, 1, 0.68, 1);
    cap(0, false);
  } else if (post) {
    ring(0, 1.19, 0.28);
    ring(0.52 * wear, 1.19, 0.6);
    ring(0.72 * wear, 1, 0.86);
    ring(0.91 * wear, 1, 0.62, 1);
  } else {
    ring(0, 1.18, 0.23);
    ring(0.2 * wear, 1.18, 0.52);
    ring(0.33 * wear, 1.04, 0.82);
    ring(0.4 * wear, 0.98, 0.26);
    ring(0.45 * wear, 1.05, 0.65);
    ring(0.89 * wear, 1.05, 0.43);
    ring(0.96 * wear, 1.09, 0.92);
    ring(1.04 * wear, 0.99, 0.49);
    ring(1.26 * wear, 0.99, 0.7, 1);
  }
  if (!post && h > r * 4.5) {
    // A narrow recessed joint between courses. Its height varies from pillar to pillar.
    const bed = h * (0.47 + 0.055 * Math.sin(phase));
    ring(bed - 0.025, 0.96, 0.62, 1);
    ring(bed, 0.9, 0.17, 1);
    ring(bed + 0.025, 0.96, 0.8, 1);
  }
  if (whole) {
    ring(h - r * 0.86, 0.92, 0.66, 1);
    ring(h - r * 0.64, 0.93, 0.42);
    ring(h - r * 0.57, 1.03, 0.78);
    ring(h - r * 0.39, 1, 0.46);
    ring(h - r * 0.12, 1.24, 0.79);
    ring(h, 1.24, 0.6);
  } else {
    ring(-0.16 * wear, 0.98, 0.68, 1, true);
    if (!post) ring(-0.065 * wear, 0.95, 0.86, 0.75, true);
    ring(0, 0.84, 0.92, 0.35, true);
  }
  // Even the whole shafts need a stone bed under the capital, read from above by lab trialrocks.
  cap(previous, true);

  // The keeper's split diamond in relief on the collar. Anchor the points in its stone and lift the centre.
  if (!drum && !post) {
    for (let i = 0; i < sides; i += 4) {
      const { x, z } = chips[i];
      const start = pos.length / 3;
      for (const [u, v, distance] of [[0, 0, 1.135], [-0.247, 0, 1], [0, -0.245, 1.04], [0.247, 0, 1], [0, 0.245, 1.04]]) {
        pos.push(r * (x * distance + z * u), (0.67 + v) * wear, r * (z * distance - x * u));
        uv.push(phase + u, phase + v);
        // Bronze along the bevel with a fleck of turquoise at the heart.
        if (u === 0 && v === 0) tint.push(0.26, 1.35, 1.46);
        else tint.push(1.42, 0.79, 0.27);
      }
      for (let k = 0; k < 4; k++) index.push(start, start + 1 + k, start + 1 + (k + 1) % 4);
    }
  }

  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setAttribute('color', floats(new Float32Array(tint), 3));
  g.setIndex(index);
  return creased(g, 0.52);
}
