// The Guardian's Deep (data/houses/trialsDeep.ts: its size, where he's set down, the way back): where the Trial is
// fought.
// The chamber's island, built by the chamber's own builder (`buildIsland` in houses/trials.ts) under a larger shape
// (`shapedAs`, trials/shape.ts): twice the island's reach, the cavern's walls twice as far and its roof 20 m higher,
// no tunnel and no front where the island meets the rock, the Trial's ruins round its stone (trials/ruins.ts) on a
// floor kept clear of loose rock out to `FIGHT_FLOOR`. Behind where he's set down, the way back: a ring of glyphs on
// the floor with motes rising off it (no light of its own: the room's ten are the island's). Built as a trial first
// needs it (`House.later`, `Arena.buildRoom`), under its loading bar.
import { AdditiveBlending, Color, Mesh, Node, UnlitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES } from '../../data/houses';
import { DEEP } from '../../data/houses/trialsDeep';
import { CHAMBER } from '../../data/sunkenTrials';
import { runeCircle } from '../../core/textures';
import { nearGlow } from '../../core/effectGlow';
import { laid, type Laid } from '../rooms';
import { buildIsland, type IslandLaid } from './trials';
import { shapedAs, type IslandShape } from '../trials/shape';

/** how far round the stone the Trial is fought (m): no loose rock lies on it, only its ruins (`trials/ruins.ts`) */
const FIGHT_FLOOR = 20;

/** The Deep's island: the chamber's twice over, with no front where the cavern's rock meets it (no tunnel comes down
 *  to it) and its crevices cut deeper, two more round its sides. */
const DEEP_SHAPE: IslandShape = {
  frontZ: 1e4,
  island: { far: DEEP.reach, front: DEEP.reach, frontHalf: -1, ease: 0.32 },
  crevices: [
    [1.95, 0.075, 8.2], [-2.35, 0.09, 9], [3.02, 0.06, 6.5], [-1.25, 0.05, 5], [1.05, 0.045, 4.4],
    [0.55, 0.04, 3.6], [-0.62, 0.045, 4.2],
  ],
  roof: 66, wallsTo: 44,
  cavern: { front: 92, far: 92 },
  mouth: { half: 0, high: 0, open: false },
  open: { from: 0, to: 0, reach: 0 },
};

/** the way back: its ring's reach and how bright (an added glow, faint: it marks a place, it lights nothing) */
export const WAY_BACK = { round: 1.15, opacity: 0.55 };

/** the way back's ring's name, which its life turns (roomLives/trialsDeep.ts) */
export const WAY_BACK_NAME = 'way back';

/** The Guardian's Deep, laid (made a room on the page: roomLives/trialsDeep.ts). */
export function* build(group: Node): Generator<void, Laid<IslandLaid>, undefined> {
  const island = shapedAs(DEEP_SHAPE, () => buildIsland(group, {
    id: 'trialsDeep', tunnel: false, ruins: true, fightFloor: FIGHT_FLOOR, rocks: 120, rim: 260, rimBlocks: 38,
    kerbAt: DEEP.reach - 2, fog: 280, seed: 9177, lit: 2.4, stone: false,
    above: { z: DEEP.arrive.z - 8, high: 16, reach: 36, strength: 150 },
  }));
  // --- the way back: a ring of glyphs on the floor behind where he's set down (its motes the page's) ---
  const [x, z] = HOUSES.trialsDeep.out!.at!;
  const look = nearGlow(new UnlitMaterial({
    map: runeCircle(11, 256), color: new Color(CHAMBER.vein).multiplyScalar(1.1), transparent: true,
    opacity: WAY_BACK.opacity, blending: AdditiveBlending, depthWrite: false,
  }));
  const ring = new Mesh(shapes.plane(WAY_BACK.round * 2, WAY_BACK.round * 2).rotateX(-Math.PI / 2), look);
  ring.name = WAY_BACK_NAME;
  ring.position.set(x, 0.03, z);
  group.add(ring);
  return laid('trialsDeep', group, island.life);
}
