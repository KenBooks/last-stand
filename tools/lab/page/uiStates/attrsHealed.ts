// `lab ui`'s `attrsHealed` state (`../uiKit.ts` `Steps`): the inventory's Attributes tab while a heal comes in on the
// hero, his Health regeneration's row and its breakdown read as each case of it holds (from play: "in attributes
// showing incorrect value on healing... same as without healing": at his most Health the row read his gear's figure,
// and the breakdown "Lifethread +0.0 / s healed now", the heal recorded as what he took). Healed through the game's
// own Lifethread (`../uiThread.ts`), any class:
// - at his most Health (the owner's case, pictured with its breakdown open): the row his gear's regeneration and the
//   beam's rate, in green with Lifethread's icon, the breakdown giving the beam's rate and saying he's full;
// - at 30% Health: the same rate, the breakdown not saying he's full;
// - a partner's beam on him too (`flowHeal` from a second healer): both beams' rates summed, from 2 healers.
// Its canary holds a beam that heals nothing, which every case must find.
import { G } from '../../../../src/state';
import { updateAttributes } from '../../../../src/ui/attributes';
import { flowHeal, threadHeal } from '../../../../src/combat/skills/lifethread';
import { hideTooltip } from '../../../../src/ui/tooltip';
import type { Player } from '../../../../src/entities/player';
import type { SkillDef } from '../../../../src/types';
import { showPanels, panelsBack } from '../lobbyPanels';
import { breakdownOf, cardInWindow, shownIn } from '../uiAttrsRows';
import { beginThread, endThread, holdThread, threadDef, threadRate, type Thread } from '../uiThread';
import { caught, type Found, type Steps } from '../uiKit';

/** the row the state reads */
const ROW = 'Health regeneration';
/** the hero's Health as a share of his most in the hurt case */
const HURT = 0.3;
/** the seconds each case's beams are held on before it's read */
const CASE_SECONDS = 0.5;
/** how far a figure shown to a tenth may be from what it should be */
const SLACK = 0.06;
/** the canary's plant, named in the problems it must cause */
const PLANT = 'a beam that heals nothing';
/** a partner holding his Lifethread on the hero: only ever a key of the hero's heals coming in */
const PARTNER = { name: 'a partner' } as unknown as Player;

/** the beam held on the hero while the state is open, and his Health as it was */
let held: { thread: Thread; life: number } | null = null;

/** Lifethread as the canary has it: healing nothing. */
const healingNothing = (def: SkillDef): SkillDef => ({ ...def, heal: 0, healPct: 0 });

/** One case read: its lines, and what it found wrong. */
interface CaseRead {
  lines: string[];
  problems: string[];
}

/** The row and its breakdown read against the rate it should show, `healers` beams and the hero full or not. */
function readCase(name: string, rate: number, healers: number, full: boolean): CaseRead {
  updateAttributes();
  const regen = G.player.stats.lifeRegen;
  const shown = shownIn(ROW);
  const card = breakdownOf(ROW);
  const thread = card.find((line) => line.startsWith('Lifethread')) ?? 'no Lifethread line';
  const placed = cardInWindow();
  const wanted = regen + rate;
  const lines = [
    `  ${name}: ${ROW} ${shown.text} (${shown.tone || 'plain'}; ${shown.skills.join(', ') || 'no skills'}), `
    + `should be ${wanted.toFixed(1)} / s (${regen.toFixed(1)} his gear's and ${rate.toFixed(1)} healed)`,
    `    breakdown: ${thread}`,
  ];
  if (!placed.fits) lines.push(`    breakdown's card at ${placed.box}, past the window's edge`);
  const problems: string[] = [];
  const say = (problem: string): number => problems.push(`attrsHealed: ${name}: ${problem}`);
  if (Math.abs(parseFloat(shown.text) - wanted) > SLACK) {
    say(`${ROW} reads ${shown.text}, not ${wanted.toFixed(1)} / s`);
  }
  if (shown.tone !== 'up') say(`${ROW} isn't green while healed`);
  if (!placed.fits) say(`the breakdown's card (${placed.box}) isn't within the window`);
  if (!shown.skills.includes('lifethread')) say(`Lifethread's icon isn't by ${ROW}`);
  const named = thread.match(/\+([\d.]+) \/ s/);
  if (!named || Math.abs(parseFloat(named[1]) - rate) > SLACK) {
    say(`the breakdown's Lifethread line reads "${thread}", not +${rate.toFixed(1)} / s`);
  }
  if (full !== thread.includes('Health full')) say(`the breakdown ${full ? "doesn't say" : 'says'} his Health is full`);
  if (healers > 1 && !thread.includes(`from ${healers} healers`)) say(`the breakdown doesn't say ${healers} healers`);
  return { lines, problems };
}

/** A partner's beam on the hero for `seconds`, unramped, beside his own: what the game's `flowHeal` does a frame
 *  for a partner's copy holding his Lifethread on him. Returns what it gives a second. */
function partnerBeam(def: SkillDef, seconds: number): number {
  const frameSeconds = G.dt;
  const heal = (into: number): number => threadHeal(def, 0, into) * frameSeconds;
  for (let frame = 0; frame < Math.round(seconds / frameSeconds); frame++) {
    flowHeal(G.player, heal, def.passBonus, def, PARTNER);
    holdThread(held!.thread, frameSeconds);
  }
  return threadHeal(threadDef(), 0, G.player.stats.maxLife);
}

/** The beam held afresh, healing nothing with the canary. */
function beamAgain(canary: boolean): void {
  if (!held) throw new Error('lab: ui: attrsHealed isn\'t open');
  endThread(held.thread);
  held.thread = beginThread(canary ? healingNothing(threadDef()) : threadDef());
}

/** Each case read in turn. */
function judge(canary: boolean): Found {
  const hero = G.player;
  const rate = threadRate();
  const cases: CaseRead[] = [];
  hero.life = hero.stats.maxLife;
  beamAgain(canary);
  cases.push(readCase('at his most Health', rate, 1, true));
  hero.life = hero.stats.maxLife * HURT;
  holdThread(held!.thread, CASE_SECONDS);
  cases.push(readCase(`at ${HURT * 100}% Health`, rate, 1, false));
  hero.life = hero.stats.maxLife;
  const partner = partnerBeam(canary ? healingNothing(threadDef()) : threadDef(), CASE_SECONDS);
  cases.push(readCase('a partner\'s beam on him too', rate + partner, 2, true));
  hero.life = hero.stats.maxLife;
  hideTooltip();
  const plant = canary ? ` (${PLANT})` : '';
  return {
    lines: cases.flatMap((each) => each.lines),
    problems: cases.flatMap((each) => each.problems.map((problem) => problem + plant)),
  };
}

const STATE: Steps = {
  order: 24,
  async open(lab) {
    const hero = G.player;
    await showPanels(lab, 'inventory');
    document.querySelector<HTMLElement>('.menu-right .tab[data-tab="attrs"]')!.click();
    const life = hero.life;
    hero.life = hero.stats.maxLife;
    held = { thread: beginThread(), life };
    updateAttributes();
    // (the tab laid out where the engine draws it first: opened in the click's moment, the row read no box yet and
    // its card stood in the window's corner)
    await lab.step(3);
    breakdownOf(ROW);
  },
  close() {
    hideTooltip();
    if (held) {
      endThread(held.thread);
      G.player.life = held.life;
      G.player.healsIn?.clear();
    }
    held = null;
    updateAttributes();
    document.querySelector<HTMLElement>('.menu-right .tab[data-tab="gear"], .menu-right .tab')!.click();
    panelsBack();
  },
  check: judge,
  canary: caught({ name: PLANT, what: PLANT }),
};
export default STATE;
