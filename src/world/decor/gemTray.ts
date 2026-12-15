// Odo's tiered stand. Each stone faces out of a scallop in the velvet, like a flower
// in a spray. The tallest emerald is held upright between four curved brass leaves.
import { Node, type Vec3 } from '../../engine/api/index.ts';
import { jewel } from '../decorJewel';
import { shaped, type Rgb } from '../decorCarve';
import { fineMats, part, turned } from '../decorKit';
import { relief } from '../decorRelief';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

const RUBY: Rgb = [0.78, 0.015, 0.045];
const TOPAZ: Rgb = [0.95, 0.36, 0.036];
const EMERALD: Rgb = [0.015, 0.62, 0.26];
const SAPPHIRE: Rgb = [0.028, 0.16, 0.92];
const AMETHYST: Rgb = [0.53, 0.06, 0.76];
const ICE: Rgb = [0.29, 0.78, 0.94];

// Dimensions in mm. Offset the rows so each stone can be seen from above.
const TIERS = [
  { y: 24, radius: 85, size: 20, colours: [RUBY, ICE, TOPAZ, AMETHYST, SAPPHIRE, RUBY, EMERALD, SAPPHIRE] },
  { y: 109, radius: 62, size: 18, colours: [EMERALD, RUBY, ICE, TOPAZ, AMETHYST, SAPPHIRE] },
  { y: 186, radius: 39, size: 16, colours: [AMETHYST, ICE, RUBY, TOPAZ] },
];

/** A lobed dish and its fitted blue velvet lining, both on the same outline. */
function dish(g: Node, tier: typeof TIERS[number], phase: number) {
  const { y, radius, colours } = tier;
  const r = radius / 1000, n = colours.length;
  const metal = satinMetals(), F = fineMats();
  const rim = (p: Vec3) => {
    const a = Math.atan2(p.x, p.z) - phase;
    const wave = Math.cos(n * a) * 0.09;
    p.x *= 1 + wave;
    p.z *= 1 + wave;
  };
  const tray = turned([[0, 0], [0.013, 0], [r * 0.92, 0.005], [r, 0.01], [r, 0.014],
    [r - 0.004, 0.014], [r - 0.007, 0.01], [0, 0.01]], n * 10);
  part(g, shaped(tray, rim), metal.brass, [0, y / 1000, 0]);
  const pad = turned([[0, 0.009], [r - 0.007, 0.009], [r - 0.005, 0.012],
    [r - 0.011, 0.017], [0, 0.018]], n * 10);
  part(g, shaped(pad, rim), F.velvetBlue, [0, y / 1000, 0]);

  const stem = relief(g, [0, y, 0]);
  stem.around(n, 0, 0, (branch, i) => {
    const size = tier.size;
    const centre = radius * 0.84;
    // Each socket rises from the tray and tips its stone towards the outside.
    branch.bead(metal.brass, [0, 17, centre], size * 0.71, 8, size * 0.66);
    const mount = relief(branch.g, [0, 17 + size * 0.65, centre], [0.72, 0, 0]);
    mount.hoop(metal.gold, [0, -size * 0.24, 0], size * 0.81, 1.8, true);
    part(mount.g, jewel(size, colours[i], i % 2 ? 8 : 10), F.crystal);
    mount.around(4, 0, 0, claw => {
      claw.wire(metal.gold, 1.5, [0, -size * 0.57, size * 0.46],
        [0, -size * 0.27, size * 0.85], [0, 1, size * 0.99]);
      claw.bead(metal.gold, [0, 1, size * 0.99], 2.1);
    }, Math.PI / 4);
    branch.leaf(metal.gold, [0, 7, radius * 1.06], 6, 9, 3);
  }, phase);

  if (y > 24) stem.around(3, 0, 0, arm => {
    arm.wire(metal.brass, 2.8, [0, -46, 5], [0, -27, 14], [0, -17, radius * 0.55], [0, 6, radius * 0.71]);
    arm.leaf(metal.gold, [0, -25, 15], 4, 11, 4);
  }, phase);
}

export function model(g: Node, _M: Mats): void {
  const F = fineMats(), metal = satinMetals();
  const stand = relief(g);
  part(g, turned([[0, 0], [0.064, 0], [0.068, 0.005], [0.063, 0.01], [0.041, 0.015],
    [0.023, 0.024], [0.009, 0.03], [0, 0.03]], 40), F.ebony);
  stand.hoop(metal.brass, [0, 7, 0], 66, 2, true);
  stand.wire(metal.brass, 6, [0, 22, 0], [0, 258, 0]);
  TIERS.forEach((tier, i) => {
    dish(g, tier, i === 1 ? Math.PI / 6 : 0);
    stand.bead(metal.brass, [0, tier.y + 22, 0], 11, 12, 11);
    stand.hoop(F.cobalt, [0, tier.y + 22, 0], 11, 2, true);
  });

  const lotus = relief(g, [0, 263, 0]);
  lotus.around(4, 0, 0, petal => {
    petal.wire(metal.brass, 2.6, [0, -21, 3], [0, -10, 17], [0, 2, 25], [0, 19, 26]);
    petal.leaf(metal.gold, [0, 15, 26], 6, 14, 3);
  }, Math.PI / 4);
  part(g, jewel(29, EMERALD, 8, true), F.crystal, [0, 0.283, 0], [1.35, 0, 0]);
}
