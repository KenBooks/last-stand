// `lab trophies`' live trophies: what moves on a beaten boss's trophy (world/trophies/<boss>.ts, its life a frame,
// `TrophyLife`), read as the room draws it. The Stag of Ash's tongues of flame sway (their mesh's points move from
// frame to frame) and its antlers shed embers and ash (particles spawned near it: the pools are simulated on the GPU,
// their places not read back); the Rootmother's heart beats (its
// scale moves). Each pictured as a strip of frames close up, as the player sees it. Its canary holds both trophies'
// lives still (each trophy hidden through the frames it's read, which its life waits on), which must be caught.
import { Attribute, Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { particles } from '../../../src/fx/particles';
import type { TrophyPlaceShown } from '../../../src/world/rooms';

/** the frames a life is read over (a second and a half: a heart's beat is under once a second) */
const READ_FRAMES = 90;
/** the least a flame's point and the heart's scale must move over them (m, a share) */
const LEAST_MOVE = { flames: 0.004, heart: 0.02 };
/** how near the Stag's trophy a particle counts as its own (m) */
const NEAR_STAG = 0.8;
/** a strip's frames and the frames between them, and how far off each close-up is (m): the Stag's on its flames,
 *  the Rootmother's on her heart */
const STRIP = { frames: 4, apart: 10, flames: 2.1, heart: 1.1 };

/** A mesh of `trophy` by its name, or null. */
const meshNamed = (trophy: Node | undefined, name: string): Mesh | null =>
  (trophy?.getObjectByName(name) as Mesh | undefined) ?? null;

/** The pools' spawns within `reach` of `at` counted while `during` runs (the pools are simulated on the GPU, so what
 *  they spawn is read as it's spawned, each pool's `spawn` wrapped and put back). */
async function spawnedNear(at: Vec3, reach: number, during: () => Promise<void>): Promise<number> {
  let near = 0;
  const pools = [particles.glow, particles.smoke];
  const own = pools.map((pool) => pool.spawn);
  pools.forEach((pool, k) => {
    pool.spawn = (o) => {
      const dx = o.x - at.x, dy = o.y - at.y, dz = o.z - at.z;
      if (dx * dx + dy * dy + dz * dz < reach * reach) near++;
      own[k].call(pool, o);
    };
  });
  try {
    await during();
  } finally {
    pools.forEach((pool, k) => { pool.spawn = own[k]; });
  }
  return near;
}

/** The most any of `now`'s numbers moved from `was`'s. */
function mostMoved(was: Float32Array, now: ArrayLike<number>): number {
  let most = 0;
  for (let i = 0; i < was.length; i++) most = Math.max(most, Math.abs(now[i] - was[i]));
  return most;
}

/** A strip of frames of what moves on a place's trophy (`on`, its middle framed `distance` m off) from its front,
 *  `STRIP.apart` frames between each. */
async function strip(lab: Lab, place: TrophyPlaceShown, on: Mesh, distance: number, label: string,
  moments: Pictured[]): Promise<void> {
  G.player.facing = Math.atan2(place.out.x, place.out.z);
  on.geometry.computeBoundingBox();
  const at = on.localToWorld(on.geometry.boundingBox!.getCenter(new Vec3()));
  for (let k = 0; k < STRIP.frames; k++) {
    if (k) await lab.step(STRIP.apart);
    const notes = [`${place.boss}'s trophy, frame ${k * STRIP.apart}`];
    moments.push(lab.picture(`trophies-${label}-${k + 1}`, ['front'], notes, { at, distance }));
  }
}

/** The live trophies read and pictured, every boss beaten: a line each, and what's wrong. */
export async function livesRead(lab: Lab, places: TrophyPlaceShown[], moments: Pictured[], canary: boolean): Promise<{
  lines: string[]; problems: string[];
}> {
  const stag = places.find((p) => p.boss === 'stag');
  const root = places.find((p) => p.boss === 'rootmother');
  const flames = meshNamed(stag?.trophy, 'trophy stag flames');
  const heart = meshNamed(root?.trophy, 'trophy rootmother heart');
  if (!stag?.trophy || !root?.trophy || !flames || !heart) {
    return { lines: ['no live trophies in this tree'], problems: [] };
  }
  // (the canary: both trophies held hidden through the frames read, so their lives stand still)
  if (canary) stag.trophy.visible = root.trophy.visible = false;
  const position = flames.geometry.attributes.position as Attribute;
  const was = (position.array as Float32Array).slice();
  let least = Infinity, most = -Infinity, shed = 0;
  const stagAt = stag.trophy.getWorldPosition(new Vec3());
  shed = await spawnedNear(stagAt, NEAR_STAG, async () => {
    for (let f = 0; f < READ_FRAMES; f++) {
      await lab.step(1);
      least = Math.min(least, heart.scale.x);
      most = Math.max(most, heart.scale.x);
    }
  });
  const swayed = mostMoved(was, position.array as Float32Array);
  const beat = (most - least) / Math.max(least, 1e-6);
  stag.trophy.visible = root.trophy.visible = true;
  const lines = [
    `the Stag's flames: their points moved up to ${(swayed * 100).toFixed(1)} cm over ${READ_FRAMES} frames, `
      + `${shed} embers and wisps of smoke and ash spawned near it`,
    `the Rootmother's heart: its scale ${(beat * 100).toFixed(1)}% between its least and its most`,
  ];
  const problems: string[] = [];
  if (swayed < LEAST_MOVE.flames) problems.push("the Stag's flames stood still: its trophy's life never ran");
  if (!shed) problems.push("the Stag's trophy shed nothing: no ember, smoke or ash near it");
  if (beat < LEAST_MOVE.heart) problems.push("the Rootmother's heart never beat: its trophy's life never ran");
  if (!canary) {
    await strip(lab, stag, flames, STRIP.flames, 'stag-fire', moments);
    await strip(lab, root, heart, STRIP.heart, 'rootmother-beat', moments);
  }
  return { lines, problems };
}
