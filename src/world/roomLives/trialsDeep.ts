// What the Guardian's Deep does as it runs, made a room on the page from its island as laid
// (world/houses/trialsDeep.ts): the island's (`liveIsland` in world/trials/islandLive.ts), and the way back's ring
// of glyphs turning slowly behind where he's set down, motes rising off it.
import type { Mesh, UnlitMaterial } from '../../engine/api/index.ts';
import { HOUSES } from '../../data/houses';
import { CHAMBER } from '../../data/sunkenTrials';
import { col, particles } from '../../fx/particles';
import { rand, TAU } from '../../util';
import type { Laid, Room } from '../rooms';
import type { IslandLaid } from '../houses/trials';
import { WAY_BACK, WAY_BACK_NAME } from '../houses/trialsDeep';
import { liveIsland } from '../trials/islandLive';

/** The Deep made a room from its island as laid, its way back moving. */
export function life(made: Laid<IslandLaid>): Room {
  const room = liveIsland(made);
  const ring = made.group.getObjectByName(WAY_BACK_NAME) as Mesh | undefined;
  if (!ring) throw new Error('the Deep has no way back');
  const look = ring.material as UnlitMaterial;
  const [x, z] = HOUSES.trialsDeep.out!.at!;
  let due = 0;
  const update = room.update;
  room.update = (dt, t) => {
    update(dt, t);
    ring.rotation.y = t * 0.15;
    // (slowly, as the stone's own motes: nothing here flashes)
    look.opacity = WAY_BACK.opacity * (0.8 + 0.2 * Math.sin(t * TAU * CHAMBER.pulse));
    due += dt * 6;
    for (; due >= 1; due--) {
      const a = rand(0, TAU), r = rand(0.2, WAY_BACK.round);
      particles.glow.spawn({
        x: x + Math.sin(a) * r, y: rand(0.05, 0.3), z: z + Math.cos(a) * r,
        vx: 0, vy: rand(0.25, 0.6), vz: 0, life: rand(1.6, 2.6), size: rand(0.02, 0.04), sizeEnd: 0.006,
        color: col(CHAMBER.core, 0.6), colorEnd: col(CHAMBER.vein, 0), gravity: 0, drag: 0.1,
      });
    }
  };
  return room;
}
