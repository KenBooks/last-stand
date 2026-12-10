// Colossus Form at the waves (tools/lab `colossusscale`; combat/colossusState.ts, docs/agents/colossus-form.md): a
// step of his at wave 1, 20 and 60 against that wave's foes, as a run that far would bring them, each struck by the
// step as the game deals it (his blow's share and the foe's life's): what it takes off a husk and a brute is held to
// a share of each one's life that still matters, and a boss's to its smaller share, the same at every wave. A blow's
// share taken and the step's ring are read at each wave too: less taken and a wider ring the later it is, a husk
// stood past the first wave's ring struck only once the ring has grown to it.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import { G } from '../../../src/state';
import { ENEMIES, SCALING, type EnemyId } from '../../../src/data/enemies';
import { damageScale } from '../../../src/combat/damage';
import {
  FORM, formTaken, ownBlow, stepDamageOn, stepRadiusAt,
} from '../../../src/combat/colossusState';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { castForm } from './colossusForm';

/** `fixture`: the set-up's options from the command line; `canary`: the step's old flat damage, which must fail. */
export interface ColossusScalingOptions {
  fixture: Fixture;
  canary: boolean;
}

/** the waves read, as the brief named them */
const WAVES = [1, 20, 60];
/** the foes struck at each wave: the smallest of the crypt's and its heavy */
const FOES: readonly EnemyId[] = ['husk', 'brute'];
/** the boss read by its life alone (the crypt's first rung): its model is loaded at its wave, never in a set-up */
const BOSS: EnemyId = 'colossus';
/** the old step's flat damage the canary plays */
const OLD_STEP = 60;
/** the least share of a foe's life a step must take at any wave: the life's share at the roll's low end */
const LEAST_SHARE = 0.9;
/** where the far husk stands ahead of his foot (m): past the first wave's ring with its own reach, inside the last's */
const FAR = 4;
/** frames of the lab's clock a second */
const FPS = 60;

/** What one wave read. */
interface WaveRead {
  wave: number;
  /** each foe struck: its most life, what the step took, its share */
  struck: { id: EnemyId; life: number; dealt: number }[];
  /** the boss's most life at this wave and what a step deals it (before the roll) */
  boss: { life: number; dealt: number };
  taken: number;
  ring: number;
  /** whether the husk stood `FAR` ahead was struck */
  farStruck: boolean;
}

type Check = (condition: boolean, message: string) => void;

/** A foe of `id` risen at `at` as wave `wave` brings it. */
async function risen(lab: Lab, id: EnemyId, at: Vec3, wave: number): Promise<Enemy> {
  const foe = lab.spawnFoe(id, at, { wave });
  await lab.until(() => !foe.spawning, 300, `the ${id} never rose`);
  return foe;
}

/** One step of his now, as his walk would take it (the stride walked, the last step long ago), and half a second. */
async function stepOnce(lab: Lab, hero: Player): Promise<void> {
  const form = hero.colossus!;
  form.walked = FORM.stride;
  form.stepAt = -Infinity;
  await lab.step(Math.round(0.5 * FPS));
}

/** The point `ahead` m before him, on his facing. */
function before(hero: Player, ahead: number, aside = 0): Vec3 {
  const sin = Math.sin(hero.facing);
  const cos = Math.cos(hero.facing);
  return hero.pos.clone().add(new Vec3(sin * ahead + cos * aside, 0, cos * ahead - sin * aside));
}

/** A step at `wave`: the foes round his foot and one far ahead struck, the boss's share worked out. */
async function readWave(lab: Lab, hero: Player, wave: number): Promise<WaveRead> {
  G.run!.wave = wave;
  hero.life = hero.stats.maxLife;
  const near = await Promise.all(FOES.map((id, i) => risen(lab, id, before(hero, 1.2, i ? -1 : 1), wave)));
  const far = await risen(lab, 'husk', before(hero, FAR), wave);
  const lives = near.map((foe) => foe.life);
  const farLife = far.life;
  await stepOnce(lab, hero);
  const struck = near.map((foe, i) => ({ id: FOES[i], life: foe.maxLife, dealt: lives[i] - Math.max(0, foe.life) }));
  const farStruck = far.life < farLife;
  for (const foe of [...near, far]) foe.life = 0;
  const bossLife = ENEMIES[BOSS].life * SCALING.life(wave);
  const boss = { boss: true, maxLife: bossLife } as Enemy;
  const bossDealt = stepDamageOn(hero, boss) * damageScale(hero.stats, ['physical']);
  return { wave, struck, boss: { life: bossLife, dealt: bossDealt }, taken: formTaken(hero), ring: stepRadiusAt(wave), farStruck };
}

/** The step's damage as it was before it scaled: a flat `OLD_STEP`, as his blow's share. */
function plantFlatStep(hero: Player): () => void {
  const was = { stepShare: FORM.stepShare, stepLife: FORM.stepLife, stepBossLife: FORM.stepBossLife };
  FORM.stepShare = OLD_STEP / ownBlow(hero);
  FORM.stepLife = 0;
  FORM.stepBossLife = 0;
  return () => Object.assign(FORM, was);
}

/** What a wave must show: each foe losing its share or more, the boss its smaller share, and the ring's reach. */
function checkWave(read: WaveRead, check: Check): void {
  for (const foe of read.struck) {
    const share = foe.dealt / foe.life;
    check(share >= FORM.stepLife * LEAST_SHARE,
      `wave ${read.wave}: a step took ${(share * 100).toFixed(2)}% of a ${foe.id}'s life`);
  }
  const bossShare = read.boss.dealt / read.boss.life;
  check(bossShare >= FORM.stepBossLife && bossShare < FORM.stepLife,
    `wave ${read.wave}: a step deals a boss ${(bossShare * 100).toFixed(2)}% of its life`);
  const reaches = read.ring + 0.3 >= Math.hypot(FAR, 0.5);
  check(read.farStruck === reaches,
    `wave ${read.wave}: the husk ${FAR} m ahead ${read.farStruck ? 'struck' : 'missed'} by a ring of ${read.ring.toFixed(2)} m`);
}

/** The waves' readings held to each other: less taken and a wider ring the later the wave. */
function checkRising(reads: WaveRead[], check: Check): void {
  for (let i = 1; i < reads.length; i++) {
    check(reads[i].taken < reads[i - 1].taken, `wave ${reads[i].wave} takes no less than wave ${reads[i - 1].wave}`);
    check(reads[i].ring > reads[i - 1].ring, `wave ${reads[i].wave}'s ring no wider than wave ${reads[i - 1].wave}'s`);
  }
  const first = reads[0];
  const last = reads[reads.length - 1];
  check(Math.abs(first.taken - FORM.taken) < 0.01, `wave 1 takes ${first.taken.toFixed(3)}, not ${FORM.taken}`);
  check(Math.abs(last.taken - FORM.takenLate) < 0.01, `wave 60 takes ${last.taken.toFixed(3)}, not ${FORM.takenLate}`);
}

/** A wave's line: what a step dealt each foe and its share, the boss's, a blow's share taken and the ring. */
function lineOf(read: WaveRead): string {
  const foes = read.struck.map((foe) =>
    `${foe.id} ${foe.dealt.toFixed(0)} of ${foe.life.toFixed(0)} (${(foe.dealt / foe.life * 100).toFixed(1)}%)`);
  const boss = `boss ${read.boss.dealt.toFixed(0)} of ${read.boss.life.toFixed(0)} `
    + `(${(read.boss.dealt / read.boss.life * 100).toFixed(2)}%)`;
  return `wave ${read.wave}: a step ${foes.join(', ')}, ${boss}; taken ${read.taken.toFixed(3)}; `
    + `ring ${read.ring.toFixed(2)} m (the husk ${FAR} m ahead ${read.farStruck ? 'struck' : 'out of it'})`;
}

/** The form cast and grown, then a step at each wave, read and held to what scales. */
export async function colossusScaling(lab: Lab, options: ColossusScalingOptions): Promise<Report> {
  const problems: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) problems.push(message);
  };
  await lab.setup({ ...options.fixture, view: options.fixture.view ?? 'third' });
  const hero = lab.player;
  if (!G.run) throw new Error('no run: the set-up left him in the village');
  const runWave = G.run.wave;
  const crit = hero.stats.crit;
  // (no critical hit: the step's share is read without it)
  hero.stats.crit = 0;
  const unplant = options.canary ? plantFlatStep(hero) : () => {};
  const reads: WaveRead[] = [];
  try {
    castForm(hero, check);
    await lab.until(() => (hero.colossus?.grown ?? 0) >= 1, 120, 'the form never grew');
    for (const wave of WAVES) reads.push(await readWave(lab, hero, wave));
  } finally {
    unplant();
    hero.stats.crit = crit;
    G.run.wave = runWave;
  }
  reads.forEach((read) => checkWave(read, check));
  checkRising(reads, check);
  const blow = `his blow ${ownBlow(hero).toFixed(0)} before his bonuses (x${damageScale(hero.stats, ['physical']).toFixed(2)})`;
  return { text: [blow, ...reads.map(lineOf)].join('\n'), problems };
}
