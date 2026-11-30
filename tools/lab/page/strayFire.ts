// `lab drag --scenarios stray`: foes' friendly fire (`FRIENDLY_FIRE`, `strayHit` in src/entities/enemyAI.ts) at the
// room's two ends, its whole share and off (src/combat/foeFire.ts, the create page's Foes' friendly fire): a Rift
// Witch's bolt fired at the hero through a husk standing in its way, and a brute's slam landing on a husk. At the whole
// share the bolt ends on the husk and hurts it, the hero untouched, and the slam hurts the husk; off, the bolt flies
// through the husk to the hero, and the slam leaves the husk whole. `--canary` leaves foes' fire on where the room
// says off, which must be caught. A tree without the room's share (main) reads its whole share alone. Then the
// slammers' kinds (strayKinds.ts): a slam and a lava splash spare their own kind and strike other foes, a vine none.
import * as THREE from 'three';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { FX } from '../../../src/entities/enemyAI';
import { G } from '../../../src/state';
import { RAGDOLL_POINTS } from '../../../src/entities/ragdoll';
import { strayKinds } from './strayKinds';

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

/** a husk's life for the kill: less than the bolt deals */
const FRAIL = 20;
/** frames its body is followed after the kill, and the farthest it may be thrown (m): a kill's fling at its most
 *  (`FLING.most`, 10 m/s, a bolt's 60 on a husk of 20 as a hero's kill of that overkill) throws it 6 m */
const FALLEN = 90;
const THROWN = 8;

/** What became of a husk a foe's bolt killed: its body made, where it lay, and the frames it was there. */
interface Killed { died: boolean; body: boolean; thrown: number; seen: number }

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

/**
 * A frail husk in the witch's line, killed by her bolt: it must fall as a body (a corpse, its model in the scene,
 * shown, among the foes) and lie near where it fell, frame after frame (from play: "when enemy shooter hit a mob
 * (friendly), they disappeared"). `canary`: its body taken away as it dies.
 */
async function killPass(lab: Lab, setUp: () => Promise<void>, canary: boolean): Promise<Killed> {
  await setUp();
  const [x, z] = AT;
  const hero = lab.player;
  hero.stats.maxLife = 1e6;
  hero.life = 1e6;
  const husk = await standing(lab, 'husk', x + HUSK_OUT, z);
  (husk as { maxLife: number }).maxLife = FRAIL;
  husk.life = FRAIL;
  const witch = await standing(lab, 'witch', x + WITCH_OUT, z);
  if (foeFireModule) foeFireModule.foeFire.share = 1;
  if (canary) husk.onDeath.push(() => { husk.obj.visible = false; });
  const fell = husk.pos.clone();
  const angle = Math.atan2(hero.pos.x - witch.pos.x, hero.pos.z - witch.pos.z);
  FX.bolt(witch.id, witch.pos.x, witch.pos.z, angle, DAMAGE);
  await lab.until(() => !husk.alive, FLIGHT, 'the bolt never killed the husk').catch(() => undefined);
  const died = !husk.alive;
  const body = !!husk.corpse;
  let seen = 0;
  let thrown = 0;
  for (let frame = 0; frame < FALLEN && died; frame++) {
    await lab.step(1);
    const dissolved = husk.model.kit.u.uDissolve.value;
    const there = G.enemies.includes(husk) && husk.obj.visible && !!husk.obj.parent && dissolved < 0.5;
    if (there) seen++;
    thrown = Math.max(thrown, farthestPart(husk, fell));
  }
  return { died, body, thrown, seen };
}

/** How far from `fell` the body's farthest part is (m, along the floor): its ragdoll's points, or its model's place. */
function farthestPart(foe: Enemy, fell: THREE.Vector3): number {
  const ragdoll = foe.corpse?.ragdoll;
  const from = (x: number, z: number) => Math.hypot(x - fell.x, z - fell.z);
  if (!ragdoll) return from(foe.obj.position.x, foe.obj.position.z);
  let farthest = 0;
  for (let i = 0; i < RAGDOLL_POINTS.length; i++) {
    const point = ragdoll.point(i, _point);
    farthest = Math.max(farthest, from(point.x, point.z));
  }
  return farthest;
}
const _point = new THREE.Vector3();

/** The problems with a husk killed by a foe's bolt. */
function killProblems(killed: Killed): string[] {
  if (!killed.died) return ['stray: a foe\'s bolt never killed the frail husk in its way'];
  const problems: string[] = [];
  if (!killed.body) problems.push('stray: a foe killed by a foe\'s bolt left no body');
  if (killed.seen < FALLEN) {
    problems.push(`stray: a foe killed by a foe's bolt was shown ${killed.seen} of ${FALLEN} frames after`);
  }
  if (killed.thrown > THROWN) {
    problems.push(`stray: a foe killed by a foe's bolt was thrown ${r1(killed.thrown)} m`);
  }
  return problems;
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
  const killed = await killPass(lab, setUp, canary);
  lines.push(`stray: a frail husk killed by the bolt: ${killed.died ? 'died' : 'lived'}, `
    + `${killed.body ? 'a body' : 'no body'}, shown ${killed.seen} of ${FALLEN} frames after, `
    + `thrown ${r1(killed.thrown)} m`);
  const killedProblems = killProblems(killed);
  if (!canary) problems.push(...killedProblems);
  else if (killedProblems.length) lines.push('stray: canary, the killed husk\'s body taken away: caught');
  else problems.push('stray: the canary\'s body taken away went unseen');
  const kinds = await strayKinds(lab, setUp, canary);
  lines.push(...kinds.lines);
  problems.push(...kinds.problems);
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
