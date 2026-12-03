// `lab hedgeward`'s yard (page/hedgeward.ts): what the ranger leaves in the village's training yard comes down on its
// own (#905, from Kenneth: "Make Hedgeward... Despawn in Training Grounds After a Certain Amount of Time Instead of
// Staying Permanently", "Also arrows should despawn in training grounds as well"). In a run a wall comes down as the
// party continues and the arrows dissolve as a wave is won; the yard has no waves, and both stayed for good. Played
// as the player does it from the yard's spot: a wall raised beside him, arrows loosed into the middle dummy and the
// floor; then the arrows gone by `ARROWS_GONE` s with the wall still standing (no early pop), the wall coming apart by
// `WALL_GONE` s, its look fading over frames rather than vanishing, and a volley past the yard's cap leaving no more
// than the cap standing. `--canary` holds the wall's yard time off (`holdYardTime`), which must be caught.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import type { Ward } from '../../../src/world/wards';
import { G } from '../../../src/state';
import { YARD, YARD_DUMMIES, yardToWorld } from '../../../src/data/village';
import { faceCamera } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { wards } from '../../../src/world/wards';
import { spentStats } from '../../../src/fx/stuckArrows';
// (the modules whole: a commit from before #905 has neither name, and the case runs there for the pictures before)
import * as stuckModule from '../../../src/fx/stuckArrows';
import * as hedgewardModule from '../../../src/combat/skills/hedgeward';

/** the arrows must be gone by this long after the last was loosed (s), the wall by this long after it rose (s) */
const ARROWS_GONE = 20, WALL_GONE = 36;
/** the wall must still stand this long after it rose (s): it comes down at its time, not as the arrows go */
const WALL_STANDS = 20;
/** its look must take at least this many frames to come apart (a pop is one) */
const FADES_OVER = 10;
/** arrows loosed into the dummy and the floor, and a volley loosed past the yard's cap */
const INTO_DUMMY = 3, INTO_FLOOR = 3, VOLLEY = 80;
/** frames between two of his shots */
const BETWEEN_SHOTS = 45;

/** What the case is handed by `hedgeward()`: how to raise a wall at an aim, and whether to plant its fault. */
export interface YardCase {
  raise: (aim: Vec3) => Promise<Ward>;
  canary: boolean;
}

/** What the case says. */
interface YardOutcome {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** How many walls' looks are in the scene. */
const looks = (): number => G.scene.children.filter((o) => o.name === 'hedgeward').length;

/** The yard's cap on arrows standing, where the game has one. */
const yardCap = (): number | undefined => (stuckModule as { YARD_MAX?: number }).YARD_MAX;

/** The game's switch holding the wall's yard time off, where it has one. */
function yardTimeHold(): ((off: boolean) => void) | undefined {
  return (hedgewardModule as { holdYardTime?: (off: boolean) => void }).holdYardTime;
}

/** One of the ranger's own shots loosed at `aim` (his first skill, as dummyHit looses it). */
function loose(lab: Lab, aim: Vec3): void {
  const hero = lab.player;
  const shot = hero.skillOf('nockShot');
  if (!shot) throw new Error(`lab: hedgeward yard: the ${hero.cls.id} has no Nockshot`);
  hero.energy = hero.stats.maxEnergy;
  hero.fire(shot, aim);
}

/** The floor's point `forward` m ahead of him and `aside` m across. */
function floorAt(lab: Lab, ahead: Vec3, across: Vec3, forward: number, aside: number): Vec3 {
  const at = lab.player.pos.clone().addScaledVector(ahead, forward).addScaledVector(across, aside);
  return new Vec3(at.x, groundHeight(at.x, at.z), at.z);
}

/** The frame the wall left the arena's walls, and the frame its look was gone, watched until `last`. */
async function watchWallEnd(lab: Lab, ward: Ward, from: number, last: number): Promise<[number, number]> {
  let removedAt = -1;
  for (let frame = from; frame < last; frame++) {
    await lab.step(1);
    if (removedAt < 0 && !wards.includes(ward)) removedAt = frame;
    if (removedAt >= 0 && looks() === 0) return [removedAt, frame];
  }
  return [removedAt, -1];
}

/** The case run: its lines and problems, and its pictures. */
export async function yard(lab: Lab, c: YardCase): Promise<YardOutcome> {
  if (G.mode !== 'menu' || G.arena.place !== 'village') {
    throw new Error('lab: hedgeward yard: expected the village lobby');
  }
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const holdYardTime = yardTimeHold();
  if (c.canary && !holdYardTime) throw new Error('lab: hedgeward yard: no yard time to plant (a commit before #905)');
  // --- the yard's spot, the dummies before him ---
  const [x, z] = yardToWorld(0, -2);
  lab.player.walkTo = null;
  lab.player.place(new Vec3(x, groundHeight(x, z), z), YARD.turn);
  faceCamera(YARD.turn);
  await lab.step(30);
  const [dummyX, dummyZ] = YARD_DUMMIES[1];
  const dummy = G.enemies.find((foe) => foe.meter && Math.hypot(foe.pos.x - dummyX, foe.pos.z - dummyZ) < 0.1);
  if (!dummy) throw new Error('lab: hedgeward yard: no middle training dummy');
  await lab.until(() => !dummy.invulnerable, 150, 'the dummy never became targetable');
  const ahead = new Vec3(Math.sin(YARD.turn), 0, Math.cos(YARD.turn));
  const across = new Vec3(ahead.z, 0, -ahead.x);
  holdYardTime?.(c.canary);
  try {
    // --- a wall beside him, arrows into the dummy and the floor on his other side ---
    const ward = await c.raise(lab.player.pos.clone().addScaledVector(across, 2.6));
    let frame = 0;
    const atDummy = new Vec3(dummy.pos.x, dummy.obj.position.y + dummy.height * 0.56, dummy.pos.z);
    for (let i = 0; i < INTO_DUMMY + INTO_FLOOR; i++) {
      loose(lab, i < INTO_DUMMY ? atDummy : floorAt(lab, ahead, across, 2 + i * 0.5, -1.5 - 0.4 * i));
      await lab.step(BETWEEN_SHOTS);
      frame += BETWEEN_SHOTS;
    }
    const stuck = spentStats().all;
    const standing = wards.includes(ward) ? 'standing' : 'GONE';
    lines.push(`yard: ${INTO_DUMMY + INTO_FLOOR} arrows loosed, ${stuck} stuck, the wall ${standing}`);
    if (!stuck) problems.push('yard: no arrow stuck in the dummy or the floor');
    moments.push(await lab.screen('yard 1: the wall and the arrows'));
    // --- the arrows gone, the wall still standing ---
    await lab.step(ARROWS_GONE * 60);
    frame += ARROWS_GONE * 60;
    const left = spentStats().all;
    const stands = wards.includes(ward);
    lines.push(`yard: ${ARROWS_GONE} s on, ${left} arrows left, the wall ${stands ? 'standing' : 'GONE'}`);
    if (left) problems.push(`yard: ${left} arrows still there ${ARROWS_GONE} s on`);
    if (!stands && frame / 60 < WALL_STANDS) problems.push(`yard: the wall gone within ${WALL_STANDS} s of rising`);
    moments.push(await lab.screen(`yard 2: ${ARROWS_GONE} s on`));
    // --- the wall coming apart at its time, its look fading over frames ---
    const [removedAt, lookGoneAt] = await watchWallEnd(lab, ward, frame, WALL_GONE * 60);
    if (removedAt < 0) {
      lines.push(`yard: the wall still standing ${WALL_GONE} s on`);
      problems.push(`yard: the wall still stood ${WALL_GONE} s after it rose`);
    } else {
      const over = lookGoneAt < 0 ? -1 : lookGoneAt - removedAt;
      const fade = over < 0 ? 'NEVER' : `over ${over} frames`;
      lines.push(`yard: the wall came down ${(removedAt / 60).toFixed(1)} s after it rose, its look gone ${fade}`);
      if (over < 0) problems.push('yard: the wall\'s look stayed after it came down');
      else if (over < FADES_OVER) problems.push(`yard: the wall popped (its look gone in ${over} frames)`);
    }
    moments.push(await lab.screen(`yard 3: ${WALL_GONE} s on`));
    // --- a volley past the yard's cap ---
    for (let i = 0; i < VOLLEY; i++) {
      loose(lab, floorAt(lab, ahead, across, 2 + (i % 8) * 0.3, -1 - (i % 5) * 0.3));
      await lab.step(3);
    }
    await lab.step(90);
    const after = spentStats();
    const kept = after.all - after.fading;
    lines.push(`yard: a volley of ${VOLLEY}, ${kept} standing (the yard's cap ${yardCap() ?? 'none'})`);
    if (kept > (yardCap() ?? 0)) problems.push(`yard: ${kept} arrows standing after a volley of ${VOLLEY}`);
  } finally {
    holdYardTime?.(false);
  }
  return { lines, problems, moments };
}
