// `lab drag --scenarios stray`: foes' friendly fire (`FRIENDLY_FIRE`, `strayHit` in src/entities/enemyAI.ts) at the
// room's two ends, its whole share and off (src/combat/foeFire.ts, the create page's Foes' friendly fire): a Rift
// Witch's bolt fired at the hero through a husk standing in its way, and a brute's slam landing on a husk. At the whole
// share the bolt ends on the husk and hurts it, the hero untouched, and the slam hurts the husk; off, the bolt flies
// through the husk to the hero, and the slam leaves the husk whole. `--canary` leaves foes' fire on where the room
// says off, which must be caught. A tree without the room's share (main) reads its whole share alone.
import * as THREE from 'three';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { FX } from '../../../src/entities/enemyAI';

/** The room's share of foes' fire, where the tree has it. */
interface FoeFireModule { foeFire: { share: number } }
const foeFireModule = Object.values(import.meta.glob<FoeFireModule>('../../../src/combat/foeFire.ts',
  { eager: true }))[0];

/** what the scenario found: its lines and its problems */
export interface StrayFound { lines: string[]; problems: string[] }

/** the damage the bolt and the slam carry */
const DAMAGE = 60;
/** where the hero stands, and how far out along +x the husk and the shooter stand from him (m) */
const AT: [number, number] = [-14, 12];
const HUSK_OUT = 4;
const WITCH_OUT = 9;
/** the slam's ring (m), round the husk */
const SLAM_RADIUS = 2;
/** frames given the bolt to fly its way */
const FLIGHT = 90;

/** What a pass at one share made of the bolt and the slam. */
interface Pass { boltOnHusk: number; heroStruck: number; slamOnHusk: number }

/** A foe of `kind` at (`x`, `z`) that stands still and can't be killed, risen. */
async function standing(lab: Lab, kind: EnemyId, x: number, z: number): Promise<Enemy> {
  const foe = lab.spawnFoe(kind, new THREE.Vector3(x, 0, z), { wave: 1 });
  (foe as { maxLife: number }).maxLife = 1e9;
  foe.life = 1e9;
  await lab.until(() => !foe.spawning, 240, `the ${kind} never rose`);
  foe.dazed = Infinity;
  return foe;
}

/** The hero's hurts counted while `run` runs. */
async function heroHurts(lab: Lab, run: () => Promise<void>): Promise<number> {
  const hero = lab.player;
  const taken = hero.takeDamage;
  let hurts = 0;
  hero.takeDamage = (...args) => {
    hurts++;
    return taken.apply(hero, args);
  };
  try {
    await run();
  } finally {
    delete (hero as { takeDamage?: unknown }).takeDamage;
  }
  return hurts;
}

/** One pass with foes' fire at `share`: the bolt through the husk, then the slam on it. */
async function pass(lab: Lab, setUp: () => Promise<void>, share: number): Promise<Pass> {
  await setUp();
  const [x, z] = AT;
  const hero = lab.player;
  hero.stats.maxLife = 1e6;
  hero.life = 1e6;
  const husk = await standing(lab, 'husk', x + HUSK_OUT, z);
  const witch = await standing(lab, 'witch', x + WITCH_OUT, z);
  const brute = await standing(lab, 'brute', x + HUSK_OUT, z + 6);
  if (foeFireModule) foeFireModule.foeFire.share = share;
  const before = husk.life;
  const angle = Math.atan2(hero.pos.x - witch.pos.x, hero.pos.z - witch.pos.z);
  const heroStruck = await heroHurts(lab, async () => {
    FX.bolt(witch.id, witch.pos.x, witch.pos.z, angle, DAMAGE);
    await lab.step(FLIGHT);
  });
  const boltOnHusk = before - husk.life;
  const beforeSlam = husk.life;
  FX.slam(husk.pos.x, husk.pos.z, SLAM_RADIUS, 0xff6020, 0, DAMAGE, 4, brute.id);
  await lab.step(2);
  return { boltOnHusk, heroStruck, slamOnHusk: beforeSlam - husk.life };
}

const r1 = (value: number): string => value.toFixed(1);

const passLine = (name: string, found: Pass): string =>
  `${name}: the bolt took ${r1(found.boltOnHusk)} of the husk in its way and struck the hero ${found.heroStruck} `
  + `time(s), the slam took ${r1(found.slamOnHusk)} of the husk`;

/** The whole share and off, each a pass; `canary`: off asked, foes' fire left whole. */
export async function strayFire(lab: Lab, setUp: () => Promise<void>, canary: boolean): Promise<StrayFound> {
  const whole = await pass(lab, setUp, 1);
  const lines = [`stray: ${passLine('whole', whole)}`];
  const problems: string[] = [];
  if (whole.boltOnHusk <= 0) problems.push('stray: a foe\'s bolt passed through a foe in its way unhurt');
  if (whole.heroStruck) problems.push('stray: a foe\'s bolt flew through a foe in its way to the hero');
  if (whole.slamOnHusk <= 0) problems.push('stray: a slam left a foe in its ring unhurt');
  if (!foeFireModule) return { lines: [...lines, 'stray: this tree has no room\'s share of foes\' fire'], problems };
  const off = await pass(lab, setUp, canary ? 1 : 0);
  foeFireModule.foeFire.share = 1;
  lines.push(`stray: ${passLine('off', off)}`);
  if (off.boltOnHusk > 0 || off.slamOnHusk > 0) {
    problems.push('stray: foes\' fire off, a foe was still hurt by another');
  }
  if (!off.heroStruck) problems.push('stray: foes\' fire off, the bolt never flew through the husk to the hero');
  return { lines, problems };
}
