// The berserker's Frenzy as the game plays it (combat/frenzy.ts, combat/frenzyRules.ts): a foe's blow on him builds a
// stack whatever it deals, through the real `hurtPlayer`; Wrath casts again at once; Bloodrush casts free at a full
// Frenzy, its cooldown gone as the Frenzy fills, and builds none and holds none off as it strikes; a full Frenzy
// regenerates faster; an armed warrior is as he was. Cast again within its cooldown at a full Frenzy, Bloodrush costs
// twice the last each time, and its own again only once its whole cooldown has passed since the last.
import * as THREE from 'three';
import type { Frame, Lab, Report } from './lab';
import { G } from '../../../src/state';
import { hurtPlayer } from '../../../src/combat/damage';
import { FRENZY, RAMPAGE } from '../../../src/data/balance';
import { cooldownFor } from '../../../src/combat/frenzyRules';
import { hideTooltip, showTooltipAt, skillTooltip } from '../../../src/ui/tooltip';
import type { Player } from '../../../src/entities/player';
import type { SkillKey } from '../../../src/types';

/** `canary`: a fault the check must catch, Bloodrush given back its cooldown at a full Frenzy (`cooldown`) or its cost
 *  never raised within its cooldown (`cost`); none for the check as it is. */
export interface FrenzyOptions {
  canary: 'cooldown' | 'cost' | null;
}

type Check = (condition: boolean, message: string) => void;

/** the keys the berserker's skills sit on (data/classes/warrior.ts) */
const RUSH_KEY: SkillKey = '2';
const WRATH_KEY: SkillKey = '3';
/** a blow huge beside his Health, so only the kept-up Health of the lab lets him take it */
const HUGE = 1e6;
/** Energy enough for any run of Bloodrush's raised costs, set before each cast (a frame's regeneration takes him back
 *  down to his most) */
const PLENTY = 1e5;
/** how far ahead of him the dummy Bloodrush strikes stands (m) */
const DUMMY_AHEAD = 3;

/** The hero's stacks after one blow of `amount`, from `stacks` (a lingering tick when `attack` names one). */
function afterBlow(hero: Player, stacks: number, amount: number, attack?: 'burn' | 'strike'): number {
  hero.frenzy = stacks;
  hero.guardUntil = 0;
  const by = attack ? { foe: null, attack } : null;
  hurtPlayer(hero, amount, 'physical', null, by);
  return hero.frenzy;
}

/** Blows taken: one stack each at no damage, at a huge one, behind a ward that takes it all, and none past the cap or
 *  for a lingering tick. */
function checkBlowsTaken(hero: Player, check: Check): void {
  check(afterBlow(hero, 0, 0, 'strike') === 1, 'a blow dealing nothing built no stack');
  // (Health enough to stand it: the lab tops him up only between frames, and a blow past his Health kills him)
  hero.life = HUGE * 4;
  check(afterBlow(hero, 3, HUGE, 'strike') === 4, 'a huge blow built other than one stack');
  hero.life = hero.stats.maxLife;
  check(hero.alive, 'the huge blow killed him');
  hero.ward = { amount: HUGE, t: 10 };
  check(afterBlow(hero, 5, 50) === 6, 'a blow the ward took whole built no stack');
  hero.ward = null;
  check(afterBlow(hero, FRENZY.cap, 10, 'strike') === FRENZY.cap, 'a blow took him past the cap');
  check(afterBlow(hero, 2, 10, 'burn') === 2, "a lingering attack's tick built a stack");
  hero.frenzyAt = -Infinity;
  afterBlow(hero, 4, 10, 'strike');
  check(hero.frenzyAt === G.time, "a blow taken didn't hold the decay off");
}

/** Waits out what he's casting or dashing. */
async function settle(lab: Lab, hero: Player): Promise<void> {
  await lab.until(() => !hero.casting && !hero.dash, 200, 'the hero is still casting or dashing');
}

/** Wrath cast, then cast again the moment it ends. */
async function checkWrath(lab: Lab, hero: Player, check: Check): Promise<void> {
  const wrath = hero.skillAt(WRATH_KEY);
  if (wrath?.def.impl !== 'wrath') throw new Error(`no Wrath on ${WRATH_KEY}: ${wrath?.def.impl}`);
  hero.frenzy = 3;
  check(hero.tryCast(wrath, WRATH_KEY), 'Wrath was not cast at 3 stacks');
  await settle(lab, hero);
  check(hero.cooldownLeft('wrath') === 0, `Wrath went on a cooldown of ${hero.cooldownLeft('wrath')} s`);
  hero.frenzy = 2;
  check(hero.tryCast(wrath, WRATH_KEY), `Wrath refused straight after a cast (${hero.refused})`);
  await settle(lab, hero);
}

/** Bloodrush at a full Frenzy and below it, and a cooldown running as the Frenzy fills. */
async function checkBloodrush(lab: Lab, hero: Player, check: Check): Promise<void> {
  const rush = hero.skillAt(RUSH_KEY);
  if (rush?.def.impl !== 'bloodrush') throw new Error(`no Bloodrush on ${RUSH_KEY}: ${rush?.def.impl}`);
  const ahead = hero.pos.clone().add(new THREE.Vector3(0, 0, DUMMY_AHEAD));
  hero.frenzy = FRENZY.cap;
  check(hero.tryCast(rush, RUSH_KEY, ahead), `Bloodrush refused at a full Frenzy (${hero.refused})`);
  const left = hero.cooldownLeft('bloodrush');
  check(left === 0, `Bloodrush cast at a full Frenzy left ${left} s`);
  await settle(lab, hero);
  check(hero.tryCast(rush, RUSH_KEY, ahead), `Bloodrush refused again at a full Frenzy (${hero.refused})`);
  await settle(lab, hero);
  hero.frenzy = FRENZY.cap - 1;
  check(hero.tryCast(rush, RUSH_KEY, ahead), 'Bloodrush refused below a full Frenzy');
  const normal = hero.cooldownLeft('bloodrush');
  check(normal > 0, 'Bloodrush cast below a full Frenzy started no cooldown');
  await settle(lab, hero);
  hero.cooldowns.set('bloodrush', 4);
  afterBlow(hero, FRENZY.cap - 1, 0, 'strike');
  hero.frenzy = FRENZY.cap - 1;
  check(hero.cooldownLeft('bloodrush') === 0, 'the cooldown running as the Frenzy filled came back below it');
  // (full by any way at all, not through a stack built: a frame of it ends the cooldown too)
  hero.cooldowns.set('bloodrush', 4);
  hero.frenzy = FRENZY.cap;
  hero.frenzyAt = G.time;
  await lab.step(1);
  hero.frenzy = FRENZY.cap - 1;
  check(hero.cooldownLeft('bloodrush') === 0, 'a frame at a full Frenzy left the cooldown running below it');
}

/** Bloodrush through a dummy: struck, but no stack built and the decay not held off. */
async function checkRushBuildsNone(lab: Lab, hero: Player, check: Check): Promise<void> {
  const rush = hero.skillAt(RUSH_KEY)!;
  const at = hero.pos.clone().add(new THREE.Vector3(0, 0, DUMMY_AHEAD));
  const dummy = lab.spawnFoe('dummy', at);
  await lab.until(() => !dummy.spawning, 300, 'the dummy never rose');
  hero.frenzy = 3;
  hero.frenzyAt = -Infinity;
  hero.tryCast(rush, RUSH_KEY, at.clone().add(new THREE.Vector3(0, 0, 2)));
  await settle(lab, hero);
  check(dummy.killer === hero, 'Bloodrush never struck the dummy');
  check(hero.frenzy <= 3, `Bloodrush built Frenzy: ${hero.frenzy} from 3`);
  check(hero.frenzyAt === -Infinity, "Bloodrush's hit held the decay off");
}

/** The Health a frame of regeneration gives at `stacks`, Unchained or not. */
async function regenFrame(lab: Lab, hero: Player, stacks: number, unchainedFor: number): Promise<number> {
  hero.frenzy = stacks;
  hero.frenzyAt = G.time;
  hero.unchainedUntil = G.time + unchainedFor;
  lab.lifeShare = 0.5;
  await lab.step(1);
  return hero.life - hero.stats.maxLife * 0.5;
}

/** A full Frenzy's regeneration against none, and Unchained's most. */
async function checkRegen(lab: Lab, hero: Player, check: Check): Promise<string> {
  const plain = await regenFrame(lab, hero, 0, 0);
  const full = await regenFrame(lab, hero, FRENZY.cap, 0);
  const most = await regenFrame(lab, hero, FRENZY.unchained, 5);
  lab.lifeShare = 1;
  hero.unchainedUntil = 0;
  check(plain > 0, 'no regeneration to compare');
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6 * Math.max(1, b);
  check(near(full, plain * 2), `a full Frenzy regenerated ${(full / plain).toFixed(3)} times`);
  check(near(most, plain * 3), `Unchained at 15 regenerated ${(most / plain).toFixed(3)} times`);
  const times = (regen: number): string => `x${(regen / plain).toFixed(2)}`;
  return `regeneration a frame: ${plain.toFixed(4)} plain, ${times(full)} full, ${times(most)} at 15`;
}

/** Bloodrush chained at a full Frenzy: its key tapped every this many frames (a sixth of a second, inside its own
 *  dash and stop of some 0.7 s), this many times */
const CHAIN_EVERY = 10;
const CHAIN_TAPS = 6;

/** The frame's input for a key tapped every `every` frames: down on the first of each, up on the rest. */
function tapping(key: string, every: number, aim: THREE.Vector3): (frame: number) => Frame {
  return (frame) => ({ keys: frame % every === 0 ? [key] : [], aim });
}

/** Bloodrush's key tapped through its own dashes at a full Frenzy (the Frenzy held full): each tap a dash of its own,
 *  started where he is (from play: "bloodrush appears disabled after casting it.... for like a sec... I should be
 *  able to chain multiple when on full frenzy"). */
async function checkChain(lab: Lab, check: Check): Promise<string> {
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  hero.energy = hero.stats.maxEnergy;
  const aim = hero.pos.clone().add(new THREE.Vector3(0, 0, 6));
  let dashes = 0, last = hero.dash;
  // (Energy past his most: each dash chained within its cooldown costs twice the last, six of them 63 times one)
  const holdFull = (): void => {
    hero.frenzy = FRENZY.cap;
    hero.frenzyAt = G.time;
    hero.energy = PLENTY;
  };
  const count = (): void => {
    if (hero.dash && hero.dash !== last) dashes++;
    last = hero.dash;
  };
  const tap = tapping(RUSH_KEY, CHAIN_EVERY, aim);
  await lab.step(CHAIN_EVERY * CHAIN_TAPS, (frame) => {
    holdFull();
    return tap(frame);
  }, count);
  check(dashes === CHAIN_TAPS, `Bloodrush tapped ${CHAIN_TAPS} times at a full Frenzy dashed ${dashes} times`);
  await settle(lab, hero);
  return `Bloodrush chained: ${dashes} dashes of ${CHAIN_TAPS} taps`;
}

/** how long Bloodrush's key is held through its own dashes at a full Frenzy (frames: two seconds) */
const HELD_FRAMES = 120;

/** Bloodrush's key held down at a full Frenzy: one dash a press, never again while it's held (from play: "bloodrush
 *  drains all energy somehow", held it cast over its own dash every frame; "blood rush is not a held skill, it
 *  should not be recast as long as I'm holding"). */
async function checkHeld(lab: Lab, check: Check): Promise<string> {
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  const aim = hero.pos.clone().add(new THREE.Vector3(0, 0, 6));
  hero.energy = hero.stats.maxEnergy;
  const energy = hero.energy;
  let dashes = 0, last = hero.dash;
  const count = (): void => {
    if (hero.dash && hero.dash !== last) dashes++;
    last = hero.dash;
  };
  await lab.step(HELD_FRAMES, () => {
    hero.frenzy = FRENZY.cap;
    hero.frenzyAt = G.time;
    return { keys: [RUSH_KEY], aim };
  }, count);
  await lab.step(1, () => ({ aim }));
  const cost = hero.known.get('bloodrush')!.def.cost;
  const paid = energy - hero.energy;
  check(dashes === 1, `Bloodrush's key held two seconds dashed ${dashes} times`);
  check(paid <= cost + 1e-6, `Bloodrush's key held two seconds took ${paid.toFixed(0)} Energy`);
  await settle(lab, hero);
  return `Bloodrush held two seconds: ${dashes} dashes`;
}

/** Bloodrush cast below a full Frenzy by its key, then the Frenzy filled by a punch landing on a dummy, through the
 *  input as the player plays: its cooldown gone, and still gone once the Frenzy falls below full again (from play:
 *  "when frenzy fills, bloodrush cooldown is not always reset"). */
async function checkFilledByPunch(lab: Lab, check: Check): Promise<void> {
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  hero.energy = hero.stats.maxEnergy;
  hero.frenzy = FRENZY.cap - 1;
  hero.frenzyAt = G.time;
  const away = hero.pos.clone().add(new THREE.Vector3(6, 0, 0));
  await lab.step(1, () => ({ keys: [RUSH_KEY], aim: away }));
  await lab.step(1, () => ({ aim: away }));
  check(hero.cooldownLeft('bloodrush') > 0, 'Bloodrush cast below a full Frenzy by its key started no cooldown');
  await settle(lab, hero);
  const ahead = hero.pos.clone().add(new THREE.Vector3(0, 0, 1.2));
  const dummy = lab.spawnFoe('dummy', ahead);
  await lab.until(() => !dummy.spawning, 300, 'the dummy never rose');
  hero.frenzy = FRENZY.cap - 1;
  hero.frenzyAt = G.time;
  const target = ahead.clone().setY(1.2);
  for (let punch = 0; punch < 6 && hero.frenzy < FRENZY.cap; punch++) {
    await lab.step(1, () => ({ m0: true, aim: target }));
    await lab.step(30, () => ({ aim: target }));
  }
  check(hero.frenzy >= FRENZY.cap, `the punches never filled the Frenzy (${hero.frenzy})`);
  check(hero.cooldownLeft('bloodrush') === 0, `the Frenzy filled by a punch left ${hero.cooldownLeft('bloodrush')} s`);
  hero.frenzy = FRENZY.cap - 1;
  check(hero.cooldownLeft('bloodrush') === 0, 'the cooldown came back as the Frenzy fell below full');
}

/** how long Rampage is held each way (frames: a second, five of its blows) */
const RAMPAGE_FRAMES = 60;

/** What Rampage held for a second did: the Frenzy built, whether it held the decay off, and how far it built up
 *  (its drain's scale as the game reads it, its damage's the same: 1 for none). */
interface RampageRead { built: number; held: boolean; ramp: number }

/** The build Rampage's channel has now, as the player's drain reads it (1 for none, or no channel). */
function rampOf(hero: Player): number {
  const channel = hero.channel;
  if (!channel || channel.skill.def.impl !== 'rampage') return 1;
  return channel.skill.impl.channel ? channel.skill.impl.drainScale?.(channel.state) ?? 1 : 1;
}

/** Rampage held for a second, frenzy and its decay's wait read before and after. */
async function rampageFor(lab: Lab, hero: Player): Promise<RampageRead> {
  hero.energy = hero.stats.maxEnergy;
  hero.frenzy = 2;
  hero.frenzyAt = -Infinity;
  await lab.step(RAMPAGE_FRAMES, () => ({ m2: true }));
  const read = { built: hero.frenzy - 2, held: hero.frenzyAt !== -Infinity, ramp: rampOf(hero) };
  await lab.step(5);
  return read;
}

/** Rampage at nothing builds and holds nothing; into a dummy, it builds, its hits by the punches landed. */
async function checkRampage(lab: Lab, check: Check): Promise<string> {
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  const air = await rampageFor(lab, hero);
  // (and it decays meanwhile: no blow has landed for over the wait)
  check(air.built < 0 && !air.held, `Rampage at nothing built ${air.built} and held: ${air.held}`);
  check(air.ramp === 1, `Rampage at nothing built up to x${air.ramp.toFixed(2)}`);
  const dummy = lab.spawnFoe('dummy', hero.pos.clone().add(new THREE.Vector3(0, 0, 1.2)));
  await lab.until(() => !dummy.spawning, 300, 'the dummy never rose');
  const into = await rampageFor(lab, hero);
  check(into.built > 0 && into.held, `Rampage into a dummy built ${into.built} and held: ${into.held}`);
  // (5% a punch landed: whole punches, one each 0.2 s at its own pace or quicker)
  const punches = Math.round((into.ramp - 1) / RAMPAGE.perPunch);
  const whole = Math.abs(into.ramp - 1 - punches * RAMPAGE.perPunch) < 1e-9;
  check(punches > 0 && whole, `Rampage into a dummy built up to x${into.ramp.toFixed(3)}, not 5% a punch`);
  return `Rampage a second: at nothing x${air.ramp.toFixed(2)}, into a dummy x${into.ramp.toFixed(2)}`;
}

/** Free casting (the yard with the bag open, `Player.sandbox`): punches and Rampage landed on a dummy build Frenzy
 *  as in practice (from play: "why frenzy does not build up while inventory tab is open? thats messed up"). */
async function checkFreeCasting(lab: Lab, check: Check): Promise<string> {
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  hero.sandbox = true;
  const ahead = hero.pos.clone().add(new THREE.Vector3(0, 0, 1.2));
  const dummy = lab.spawnFoe('dummy', ahead);
  await lab.until(() => !dummy.spawning, 300, 'the dummy never rose');
  hero.frenzy = 0;
  const target = ahead.clone().setY(1.2);
  for (let punch = 0; punch < 3; punch++) {
    await lab.step(1, () => ({ m0: true, aim: target }));
    await lab.step(30, () => ({ aim: target }));
  }
  const punched = hero.frenzy;
  check(punched > 0, 'three punches on a dummy with free casting built no Frenzy');
  hero.frenzy = 0;
  await lab.step(RAMPAGE_FRAMES, () => ({ m2: true, aim: target }));
  const raged = hero.frenzy;
  check(raged > 0, 'Rampage into a dummy with free casting built no Frenzy');
  await lab.step(5);
  hero.sandbox = false;
  return `free casting: 3 punches built ${punched}, Rampage a second ${raged}`;
}

/** An armed warrior: a blow builds nothing. */
async function checkArmed(lab: Lab, check: Check): Promise<void> {
  await lab.setup({ gear: 'oneHanded' });
  const hero = lab.player;
  check(afterBlow(hero, 0, 10, 'strike') === 0, 'an armed warrior built Frenzy from a blow');
}

/** The canary planted: Bloodrush's cooldown at a full Frenzy as it was before the buff (`cooldown`), or its cost the
 *  same at every cast (`cost`), as it was before its cost run. */
function plantCanary(hero: Player, canary: 'cooldown' | 'cost'): void {
  const rush = hero.known.get('bloodrush');
  if (!rush) throw new Error('the hero knows no Bloodrush');
  if (canary === 'cooldown') rush.def = { ...rush.def, freeAtFullFrenzy: false };
  else rush.def = { ...rush.def, overCooldownCost: undefined };
}

/** Bloodrush's casts one after another at a full Frenzy, each within the cooldown of the one before */
const RUN_CASTS = 4;
/** frames between them (half a second: a dash chained at its stop) */
const RUN_GAP = 30;
/** frames of the lab's clock a second */
const FRAMES_A_SECOND = 60;

/** Steps `seconds` with the hero's Frenzy held full, casting nothing. */
async function holdFullFor(lab: Lab, hero: Player, seconds: number): Promise<void> {
  await lab.step(Math.round(seconds * FRAMES_A_SECOND), () => {
    hero.frenzy = FRENZY.cap;
    hero.frenzyAt = G.time;
    return {};
  });
}

/** The Energy one cast of Bloodrush at a full Frenzy took (refused: none). */
function paidFor(hero: Player, check: Check, aim: THREE.Vector3): number {
  const rush = hero.skillAt(RUSH_KEY)!;
  hero.frenzy = FRENZY.cap;
  hero.energy = PLENTY;
  check(hero.tryCast(rush, RUSH_KEY, aim), `Bloodrush refused at a full Frenzy (${hero.refused})`);
  return PLENTY - hero.energy;
}

/** What the skill card shown says Bloodrush costs: its words, and whether they're marked raised (red). */
interface CardCost { text: string; raised: boolean }

/** The cost on the skill card showing (none: an empty text). */
function cardCost(): CardCost {
  const cost = document.querySelector<HTMLElement>('#tooltip .tt-cost');
  return { text: cost?.textContent ?? '', raised: !!cost?.querySelector('.tt-raised') };
}

/** Bloodrush cast four times at a full Frenzy, half a second apart: each twice the last (from play: "bloodrush will
 *  cost 2x more every time its cast without a cooldown"). Then, the Frenzy held full, a cast half its cooldown after
 *  the last still costs twice the one before, and one its whole cooldown after the last costs its own again: it
 *  counts from the last cast, a full Frenzy's or not ("even if hero remains at full frenzy but stops casting
 *  bloodrush, it should reload its energy cost after 6s"). */
async function checkCostRun(lab: Lab, check: Check, canary: FrenzyOptions['canary']): Promise<string> {
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  // (planted again on the hero its set-up built: a set-up builds him afresh)
  if (canary) plantCanary(hero, canary);
  const rush = hero.skillAt(RUSH_KEY)!;
  const base = rush.def.cost;
  const aim = hero.pos.clone().add(new THREE.Vector3(0, 0, 6));
  const paid: number[] = [];
  for (let cast = 0; cast < RUN_CASTS; cast++) {
    paid.push(paidFor(hero, check, aim));
    await holdFullFor(lab, hero, RUN_GAP / FRAMES_A_SECOND);
  }
  const wanted = paid.map((_, cast) => base * 2 ** cast);
  check(paid.join() === wanted.join(), `Bloodrush at a full Frenzy paid ${paid.join(', ')}, not ${wanted.join(', ')}`);
  // (his whole cooldown, as no Frenzy waives it; the half-second gap after the last cast is already past)
  const cooldown = cooldownFor(rush.def, 0, hero.stats.cdr);
  await holdFullFor(lab, hero, cooldown / 2 - RUN_GAP / FRAMES_A_SECOND);
  const halfway = paidFor(hero, check, aim);
  check(halfway === base * 2 ** RUN_CASTS, `cast ${(cooldown / 2).toFixed(1)} s after the last it paid ${halfway}`);
  // (its card, shown as the player hovers its slot, says what the next costs, in red; and kept showing through the
  // cooldown, it comes down as the cost does: from play, "bloodrush should update its energy cost in tooltip too,
  // but mark it in red (worse than original)")
  showTooltipAt(skillTooltip(rush.def)(), { clientX: 200, clientY: 200 });
  const raised = cardCost();
  const next = base * 2 ** (RUN_CASTS + 1);
  check(raised.raised && raised.text.startsWith(`${next} Energy`),
    `its card said "${raised.text}" (red: ${raised.raised}) where the next cast costs ${next}`);
  await holdFullFor(lab, hero, cooldown + 0.1);
  const fallen = cardCost();
  hideTooltip();
  check(!fallen.raised && fallen.text === `${base} Energy`,
    `its card said "${fallen.text}" (red: ${fallen.raised}) once its cooldown ran`);
  const after = paidFor(hero, check, aim);
  check(after === base, `cast ${(cooldown + 0.1).toFixed(1)} s after the last at a full Frenzy it paid ${after}`);
  await settle(lab, hero);
  return `Bloodrush's cost at a full Frenzy: ${paid.join(', ')}, ${halfway} half its cooldown on, `
    + `${after} once it ran; its card "${raised.text}" (red: ${raised.raised}), then "${fallen.text}"`;
}

/** Every rule of the berserker's buff, on the hero as the game plays him. */
export async function frenzy(lab: Lab, options: FrenzyOptions): Promise<Report> {
  if (lab.player.cls.id !== 'warrior') throw new Error('frenzy needs --class warrior');
  const problems: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) problems.push(message);
  };
  await lab.setup({ gear: 'bare' });
  const hero = lab.player;
  hero.energy = hero.stats.maxEnergy;
  if (options.canary) plantCanary(hero, options.canary);
  checkBlowsTaken(hero, check);
  await checkWrath(lab, hero, check);
  hero.energy = hero.stats.maxEnergy;
  await checkBloodrush(lab, hero, check);
  hero.energy = hero.stats.maxEnergy;
  await checkRushBuildsNone(lab, hero, check);
  const regen = await checkRegen(lab, hero, check);
  const rampage = await checkRampage(lab, check);
  const chain = await checkChain(lab, check);
  const held = await checkHeld(lab, check);
  const costs = await checkCostRun(lab, check, options.canary);
  await checkFilledByPunch(lab, check);
  const free = await checkFreeCasting(lab, check);
  await checkArmed(lab, check);
  return {
    text: 'bare hands: blows taken, Wrath, Bloodrush at and below a full Frenzy, its dummy hit; '
      + `${regen}; ${rampage}; ${chain}; ${held}; ${costs}; filled by a punch; ${free}; armed: a blow`,
    problems,
    moments: [],
  };
}
