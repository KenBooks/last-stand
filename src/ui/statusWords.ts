// What a status effect's tooltip says it does, for the hero as he is (from play: "tooltips need to be relevant to the
// current class being played"): the way out of a hold named by the skills on his bar that give one (a dash tears a
// vine's hold, a level arrow cuts the vine, a blink passes a cage's roots, a charge tears through a crowd), and none
// he hasn't got (a mage was told an arrow cuts a vine). Pure: `Ways` is read off the bar by ui/statusRow.ts, and the
// words are unit-tested (tools/lab/test/statusWords.test.mjs).
import { STATUS, type StatusId } from '../data/statusEffects.ts';

/** The skills on the hero's bar that change what an effect's words say, each by its name; and his shield. */
export interface Ways {
  /** their dash tears a vine's hold (`SkillBase.dashes`) */
  dashes: string[];
  /** their level arrow cuts a vine (`SkillBase.cutsVines`) */
  cuts: string[];
  /** their dash passes through what stands in the way (`SkillBase.blinks`) */
  blinks: string[];
  /** they tear through a crowd unslowed (`SkillDef.ripsThrough`) */
  rips: string[];
  shield: boolean;
}

/** a hero with none of them */
export const NO_WAYS: Ways = { dashes: [], cuts: [], blinks: [], rips: [], shield: false };

/** Names as a line says them: "A", "A or B", "A, B or C". */
export function eitherOf(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/** The vines' words: how this hero gets free, or that it lets go by itself where he has no way. */
function vines(ways: Ways): string {
  const free: string[] = [];
  if (ways.dashes.length) free.push(`${eitherOf(ways.dashes)} tears you free`);
  if (ways.cuts.length) free.push(`${free.length ? 'a' : 'A'} shot of ${eitherOf(ways.cuts)} cuts the vine`);
  const out = free.length ? `${free.join('; ')}.` : 'It lets go of you in a moment.';
  return `Vines hold your feet: you can’t walk, but you can still fight. ${out}`;
}

/** The cage's words: a root broken by any blow, or this hero's blink through them. */
function caged(ways: Ways): string {
  const blink = ways.blinks.length ? `, or ${eitherOf(ways.blinks)} through them,` : '';
  return `Roots ring you in. Break a root to make a gap${blink} before the great root falls.`;
}

/** The broken guard's words: a shield's hero can't raise it either. */
function guardBroken(ways: Ways): string {
  const what = ways.shield ? 'attack, cast or raise your shield' : 'attack or cast';
  return `Your guard is broken: you can walk, but can’t ${what} until you recover.`;
}

/** The crowd's words: and the skills of his that tear through it. */
function hemmed(ways: Ways): string {
  const rips = ways.rips.length ? ` ${eitherOf(ways.rips)} tears through it unslowed.` : '';
  return `Foes crowd your way and slow your stride: more of them, and bigger ones, slow you more.${rips}`;
}

/** the effects whose words depend on the hero; the rest are `STATUS`'s own */
const FOR_HERO: Partial<Record<StatusId, (ways: Ways) => string>> = { vines, caged, guardBroken, hemmed };

/** What effect `id` does, for a hero with `ways`. */
export function statusWords(id: StatusId, ways: Ways): string {
  return FOR_HERO[id]?.(ways) ?? STATUS[id].does;
}
