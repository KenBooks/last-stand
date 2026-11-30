// `lab drag --scenarios stray`'s kinds: what a slammer's slam, lava and vine do to the foes about it (`sparesItsKind`
// in src/types.ts, `land` in src/entities/throws.ts; from play: "brute slams or lava chunks should not harm other
// brutes", "same for similar type forest mobs", "lava chunks should hit other foes that are not brutes", "but vines
// should not hit other foes in forest"). A Cinder Brute's slam and its lava's splash each land on a brute and a husk
// side by side: the brute must be left whole and the husk hurt; a Barkhide Hulk's slam lands on a Hulk and a husk
// likewise; and a Hulk's vine creeps over a husk, which it must leave whole. `--canary` takes the sparing from both
// kinds (their slams and the lava strike their own), which must be caught.
import * as THREE from 'three';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { ENEMIES } from '../../../src/data/enemies';
import { FX } from '../../../src/entities/enemyAI';
import { THROWN } from '../../../src/entities/throws';
import type { StrayFound } from './strayFire';

/** the damage each blow carries */
const DAMAGE = 60;
/** where the hero stands, and how far out along +x the struck pair stands (m), a metre apart across his line */
const AT: [number, number] = [-14, 12];
const PAIR_OUT = 7;
const PAIR_APART = 1;
/** the slam's ring (m), round the pair's middle */
const SLAM_RADIUS = 2.2;
/** the lava's flight (s), and the frames given it to land and burst */
const FLIGHT = 0.6;
const LANDED = 60;
/** the vine: from how far behind the husk it starts (m), how far it creeps, and the frames given it to pass */
const VINE_BEHIND = 4;
const VINE_LENGTH = 8;
const VINE_FRAMES = 60;

/** The kinds that spare their own, as the game has them, so the canary can take the sparing and give it back. */
const SPARING: EnemyId[] = ['brute', 'barkhulk'];

/** What one blow took from the slammer's kind beside it, and from the husk. */
interface Struck { kin: number; husk: number }

/** What the kinds' passes found. */
interface Kinds { bruteSlam: Struck; lava: Struck; hulkSlam: Struck; vineOnHusk: number }

/** A foe's kind as the `lava` and `vine` fx number it (`ENEMY_IDS` in src/entities/enemyAI.ts). */
const kindNumber = (kind: EnemyId): number => Object.keys(ENEMIES).indexOf(kind);

/** A foe of `kind` at (`x`, `z`) that stands still and can't be killed, risen. */
async function standing(lab: Lab, kind: EnemyId, x: number, z: number): Promise<Enemy> {
  const foe = lab.spawnFoe(kind, new THREE.Vector3(x, 0, z), { wave: 1 });
  (foe as { maxLife: number }).maxLife = 1e9;
  foe.life = 1e9;
  await lab.until(() => !foe.spawning, 240, `the ${kind} never rose`);
  foe.dazed = Infinity;
  return foe;
}

/** A slammer of `kind` behind a pair (one of its kind, a husk), its slam's ring over both, and what each lost. */
async function slamOnPair(lab: Lab, setUp: () => Promise<void>, kind: EnemyId): Promise<Struck> {
  await setUp();
  const [x, z] = AT;
  const slammer = await standing(lab, kind, x + PAIR_OUT + 3, z);
  const kin = await standing(lab, kind, x + PAIR_OUT, z - PAIR_APART);
  const husk = await standing(lab, 'husk', x + PAIR_OUT, z + PAIR_APART);
  const before = { kin: kin.life, husk: husk.life };
  FX.slam(x + PAIR_OUT, z, SLAM_RADIUS, 0xff6020, 0, DAMAGE, 4, slammer.id);
  await lab.step(2);
  return { kin: before.kin - kin.life, husk: before.husk - husk.life };
}

/** A brute's lava chunk landing between a brute and a husk, and what each lost to its splash. */
async function lavaOnPair(lab: Lab, setUp: () => Promise<void>): Promise<Struck> {
  await setUp();
  const [x, z] = AT;
  const thrower = await standing(lab, 'brute', x + PAIR_OUT + 6, z);
  const kin = await standing(lab, 'brute', x + PAIR_OUT, z - PAIR_APART);
  const husk = await standing(lab, 'husk', x + PAIR_OUT, z + PAIR_APART);
  const before = { kin: kin.life, husk: husk.life };
  const from = thrower.pos;
  FX.lava(thrower.id, kindNumber('brute'), from.x, 2, from.z, x + PAIR_OUT, z, FLIGHT, DAMAGE);
  await lab.step(LANDED);
  return { kin: before.kin - kin.life, husk: before.husk - husk.life };
}

/** A Hulk's vine creeping along the floor over a husk, and what the husk lost to it. */
async function vineOverHusk(lab: Lab, setUp: () => Promise<void>): Promise<number> {
  await setUp();
  const [x, z] = AT;
  const husk = await standing(lab, 'husk', x + PAIR_OUT, z + 3);
  const before = husk.life;
  // (across the hero's line, well clear of him: it creeps along +z through the husk's feet)
  FX.vine(kindNumber('barkhulk'), husk.pos.x, husk.pos.z - VINE_BEHIND, 0, VINE_LENGTH);
  if (!THROWN.some((thrown) => thrown.what === 'vine')) throw new Error('stray: the Hulk\'s vine was never laid');
  await lab.step(VINE_FRAMES);
  return before - husk.life;
}

/** The kinds' sparing taken (`spare` false) or given back as the game has it. */
function setSparing(spare: boolean, kept: Map<EnemyId, boolean | undefined>): void {
  for (const kind of SPARING) {
    const def = ENEMIES[kind] as { sparesItsKind?: boolean };
    if (!kept.has(kind)) kept.set(kind, def.sparesItsKind);
    def.sparesItsKind = spare ? kept.get(kind) : false;
  }
}

const r1 = (value: number): string => value.toFixed(1);
const struckLine = (name: string, kin: string, struck: Struck): string =>
  `stray: ${name} took ${r1(struck.kin)} of the ${kin} beside the husk, ${r1(struck.husk)} of the husk`;

/** Every pass, and its problems; with `canary`, the sparing taken from both kinds, which must be seen. */
export async function strayKinds(lab: Lab, setUp: () => Promise<void>, canary: boolean): Promise<StrayFound> {
  const kept = new Map<EnemyId, boolean | undefined>();
  if (canary) setSparing(false, kept);
  let found: Kinds;
  try {
    found = {
      bruteSlam: await slamOnPair(lab, setUp, 'brute'),
      lava: await lavaOnPair(lab, setUp),
      hulkSlam: await slamOnPair(lab, setUp, 'barkhulk'),
      vineOnHusk: await vineOverHusk(lab, setUp),
    };
  } finally {
    if (canary) setSparing(true, kept);
  }
  const lines = [
    struckLine('a brute\'s slam', 'brute', found.bruteSlam),
    struckLine('a brute\'s lava', 'brute', found.lava),
    struckLine('a Hulk\'s slam', 'Hulk', found.hulkSlam),
    `stray: a Hulk's vine took ${r1(found.vineOnHusk)} of a husk it crept over`,
  ];
  const kinStruck = found.bruteSlam.kin > 0 || found.lava.kin > 0 || found.hulkSlam.kin > 0;
  const problems: string[] = [];
  if (canary) {
    lines.push(`stray: canary, the kinds' sparing taken: ${kinStruck ? 'caught' : 'missed'}`);
    if (!kinStruck) problems.push('stray: the canary\'s kinds that strike their own went unseen');
    return { lines, problems };
  }
  if (found.bruteSlam.kin > 0) problems.push('stray: a brute\'s slam hurt another brute');
  if (found.lava.kin > 0) problems.push('stray: a brute\'s lava hurt another brute');
  if (found.hulkSlam.kin > 0) problems.push('stray: a Hulk\'s slam hurt another Hulk');
  if (found.bruteSlam.husk <= 0 || found.hulkSlam.husk <= 0) problems.push('stray: a slam left a husk unhurt');
  if (found.lava.husk <= 0) problems.push('stray: a brute\'s lava left a husk in its splash unhurt');
  if (found.vineOnHusk > 0) problems.push('stray: a Hulk\'s vine hurt a husk');
  return { lines, problems };
}
