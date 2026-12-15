// The Plumed Helm (data/decor.ts; the goods on Odo's display table, from play: "its items should be buyable curios too"):
// the nasal helm that stood there, on its carved wooden head and turned stand (world/shopArms.ts `helmOnStand`: a pointed
// bowl of smooth plate, brass strips and rivets, cheek guards on hinge knuckles, a red horsehair plume in its holder),
// built at a size to keep to a piece's room and shown grand.
import { relief } from '../decorRelief';
import { CatmullRom3, LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import { tube } from '../../engine/api/shapes/index.ts';
import { armsMats, helmOnStand, type ArmsMats } from '../shopArms';
import { fineMats, part } from '../decorKit';
import type { Mats } from '../rooms';

/** the helm on its stand is built this size of the shop's own (its plume's tip 0.47 m up), to keep to `PIECE_ROOM` */
const SCALE = 0.7;

/** the arms' materials a room's helm is built in, made once a room (each is a draw: two helms share theirs) */
const arms = new WeakMap<Mats, ArmsMats>();
let plume: LitMaterial | null = null;

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  let A = arms.get(M);
  if (!A) arms.set(M, (A = armsMats(M, F.steel)));
  plume ??= new LitMaterial({ color: 0x8a1a16, roughness: 1 });
  const { stand } = helmOnStand(M, A, plume);
  stand.scale.setScalar(SCALE);
  g.add(stand);

  // A winged crest, layered cheek scales and a garnet boss on the carved display.
  const crest = relief(stand, [0, 215, 0]);
  // Layer scarlet vanes along the original seven arching strands.
  for (let i = -12; i <= 12; i++) {
    const spread = i / 12, fall = Math.abs(i % 4) * 0.008;
    const path = new CatmullRom3([new Vec3(0, 0.191, 0), new Vec3(spread * 0.051, 0.227, -0.011),
      new Vec3(spread * 0.114, 0.243 - fall * 0.4, -0.048),
      new Vec3(spread * 0.151, 0.153 - fall, -0.137 - fall)]);
    part(crest.g, tube(path, 12, 0.0072, 6), plume);
  }
  crest.leaf(F.brass, [0, 24, 105], 22, 36, 6);
  crest.leaf(F.garnet, [0, 23, 110], 12, 21, 5);
  for (const s of [-1, 1]) {
    const wing = relief(crest.g, [s * 76, 12, 64], [0, s * 0.83, 0]);
    wing.hoop(F.brass, [0, 0, 0], 16, 3);
    wing.bead(F.garnet, [0, 0, 1], 11, 11, 6);
    for (let i = 0; i < 5; i++) {
      wing.leaf(i % 2 ? F.steel : F.brass, [s * (13 + i * 10), 34 - i * 4, 0],
        10, 51 - i * 4, 5, -s * (0.25 + i * 0.19));
    }
    for (let i = 0; i < 3; i++) {
      wing.leaf(F.steel, [0, -24 - i * 16, -i * 4], 22 - i * 3, 28, 7);
      wing.bead(F.brass, [0, -24 - i * 16, 6 - i * 4], 3);
    }
  }
  crest.hoop(F.brass, [0, -184, 0], 35, 3, true);

  // Overlapping vanes separate the plume into a garnet fan with a gold eye.
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.135;
    const fan = relief(crest.g, [0, 181, 13], [0, 0, -a]);
    fan.bead(F.velvetRed, [0, 40, 0], 12, 43, 7);
    fan.leaf(F.brass, [0, 59, 7], 6, 21, 3);
    fan.leaf(F.garnet, [0, 63, 10], 4, 9, 2);
  }
  crest.hoop(F.brass, [0, 192, 17], 24, 4);
  crest.bead(F.garnet, [0, 192, 18], 17, 18, 11);
}
