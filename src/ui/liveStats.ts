// The attributes as they are this moment, with what the hero's skills do to them laid over his gear's figures
// (ui/attributes.ts shows them): a full Frenzy's regeneration, its haste, leech and frailty, the heals coming in
// (Lifethread's, each healer's), a channel's pace, a raised shield's block, the tavern's ale. Plain numbers from his
// state, so the lab's unit tests hold them (tools/lab/test/liveStats.test.mjs).
import { FRENZY } from '../data/balance.ts';
import { regenAt } from '../combat/frenzyRules.ts';
import type { DerivedStats, SkillDef } from '../types';

/** What changes a stat now: the skill whose icon stands by it, what it does in a line, and whether it raises or lowers
 *  it (green or red). */
export interface StatMod {
  def: SkillDef;
  what: string;
  good: boolean;
}

/** A skill's heals coming in on the hero now (`LiveState.healsIn`). */
export interface HealComing {
  rate: number;
  healers: number;
  took: boolean;
  def: SkillDef;
}

/** The hero's state the live figures are worked out from (`liveOf` in ui/attributes.ts reads it off his `Player`). */
export interface LiveState {
  frenzy: number;
  unchained: boolean;
  /** the skill that builds his Frenzy (the icon a Frenzy's change shows), and Unchained's */
  frenzyDef?: SkillDef;
  unchainedDef?: SkillDef;
  /** the heals coming in now, one a skill: what they give a second together (Lifethread's, as it gives it, his room
   *  for it or not), from how many healers, whether he took any of it, and the skill */
  healsIn?: HealComing[];
  /** the channel he holds (its pace and its block) and whether he holds a shield */
  channel?: SkillDef;
  shield: boolean;
  /** the tavern's ale: its share of his Health and the waves it lasts, and its skill */
  ale?: { share: number; waves: number; def: SkillDef };
  /** Quickstep Cider: the same of his walking pace */
  cider?: { share: number; waves: number; def: SkillDef };
  /** Bramblebite Bitter: the same of every hit's damage */
  bitter?: { share: number; waves: number; def: SkillDef };
}

/** A stat's figure now and what changes it. */
export interface LiveStat {
  value: number;
  mods: StatMod[];
}

const times = (k: number): string => `×${Number(k.toFixed(2))}`;

/** What a skill's heals coming in say in its line: their rate, how many heal him, and whether he's too full to take
 *  them (shown all the same, as his regeneration is). */
function healWhat(heal: HealComing): string {
  const from = heal.healers > 1 ? ` from ${heal.healers} healers` : '';
  const full = heal.took ? '' : ' (Health full)';
  return `${heal.def.name}: +${heal.rate.toFixed(1)} / s healed${from}${full}`;
}

/** Health regeneration: a full Frenzy's share of it (Unchained's at its most), and the heals coming in on top. */
function regen(base: number, live: LiveState, mods: StatMod[]): number {
  let value = base;
  const k = regenAt(live.frenzy, live.unchained);
  const def = k > 1 + FRENZY.regen ? live.unchainedDef : live.frenzyDef;
  if (k > 1 && def) {
    const why = k > 1 + FRENZY.regen ? `Unchained at ${live.frenzy} Frenzy` : `Full Frenzy (${live.frenzy})`;
    mods.push({ def, what: `${why}: Health regeneration ${times(k)}`, good: true });
    value *= k;
  }
  for (const heal of live.healsIn ?? []) {
    mods.push({ def: heal.def, what: healWhat(heal), good: true });
    value += heal.rate;
  }
  return value;
}

/** A Frenzy's stacks on a stat: `per` points of a hundred a stack, added (haste, leech). */
function perStack(base: number, per: number, label: string, live: LiveState, mods: StatMod[]): number {
  if (live.frenzy <= 0 || !live.frenzyDef) return base;
  mods.push({ def: live.frenzyDef, what: `Frenzy ${live.frenzy}: +${per * live.frenzy}% ${label}`, good: true });
  return base + per * live.frenzy;
}

/** A reduction under a Frenzy's frailty: the damage taken after it, `FRENZY.frail` more a stack, as a reduction. */
function frail(base: number, live: LiveState, mods: StatMod[]): number {
  if (live.frenzy <= 0 || !live.frenzyDef) return base;
  const more = FRENZY.frail * live.frenzy;
  mods.push({ def: live.frenzyDef, what: `Frenzy ${live.frenzy}: ${more}% more damage taken`, good: false });
  return 100 - (100 - base) * (1 + more / 100);
}

/** The line a beer's share adds to a figure it raises. */
function beerMod(beer: LiveState['cider'], what: string, mods: StatMod[]): void {
  if (!beer || beer.share <= 1) return;
  const waves = `${beer.waves} wave${beer.waves === 1 ? '' : 's'}`;
  const says = `${beer.def.name}: +${Math.round((beer.share - 1) * 100)}% ${what} for ${waves}`;
  mods.push({ def: beer.def, what: says, good: true });
}

/** The stat `key` as it is now, from the gear's `base` figure. */
export function liveStat(key: keyof DerivedStats, base: number, live: LiveState): LiveStat {
  const mods: StatMod[] = [];
  let value = base;
  if (key === 'lifeRegen') value = regen(base, live, mods);
  else if (key === 'castSpeed') value = perStack(base, FRENZY.haste, 'attack speed', live, mods);
  else if (key === 'leech') value = perStack(base, FRENZY.leech, 'of damage dealt healed', live, mods);
  else if (key === 'armor' || key === 'resist') value = frail(base, live, mods);
  else if (key === 'moveSpeed' && live.channel?.moveMult !== undefined && live.channel.moveMult !== 1) {
    const k = live.channel.moveMult;
    mods.push({ def: live.channel, what: `${live.channel.name} held: movement ${times(k)}`, good: k > 1 });
    value *= k;
  } else if ((key === 'block' || key === 'blockAmount') && live.channel?.block && live.shield) {
    const what = key === 'block' ? 'every hit from the front blocked' : `blocks ${times(live.channel.block)}`;
    mods.push({ def: live.channel, what: `${live.channel.name} raised: ${what}`, good: true });
    value = key === 'block' ? 100 : base * live.channel.block;
  } else if (key === 'maxLife' && live.ale && live.ale.share > 1) {
    const waves = `${live.ale.waves} wave${live.ale.waves === 1 ? '' : 's'}`;
    const what = `+${Math.round((live.ale.share - 1) * 100)}% Health for ${waves}`;
    mods.push({ def: live.ale.def, what, good: true });
  }
  if (key === 'moveSpeed') beerMod(live.cider, 'walking speed', mods);
  // (the bitter multiplies the hit, not the gear's figure: shown as the All Damage it comes to)
  if (key === 'damagePct' && live.bitter && live.bitter.share > 1) {
    beerMod(live.bitter, 'damage', mods);
    value = ((1 + value / 100) * live.bitter.share - 1) * 100;
  }
  return { value, mods };
}
