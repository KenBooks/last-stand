// `lab ui`'s `attrsLive` state (`../uiKit.ts` `Steps`): the inventory's Attributes tab with the warrior at a full
// Frenzy and a Lifethread heal coming in (from play: "attributes should display modified health regen and other params
// from skills... value should be displayed in green color if modified by skill"). Health regeneration must read twice
// his gear's and the heal on top, in green, Savage Fists' and Lifethread's icons by it; casting speed green; physical
// reduction red. Its canary leaves the Frenzy a stack short and no heal coming in, which must be found.
import { G } from '../../../../src/state';
import { FRENZY } from '../../../../src/data/balance';
import mage from '../../../../src/data/classes/mage';
import { updateAttributes } from '../../../../src/ui/attributes';
import { showPanels, panelsBack } from '../lobbyPanels';
import { caught, type Found, type Steps } from '../uiKit';

/** the heal coming in a second while pictured (Lifethread's) */
const HEAL = 40;
/** what the state holds of the hero's, put back as it closes */
let kept: { frenzy: number; frenzyAt: number; healIn: typeof G.player.healIn } | null = null;
/** the canary's plant, named in the problem it must cause */
const PLANT = 'a Frenzy a stack short of full';

/** The row of the Attributes tab labelled `label`. */
function rowOf(label: string): HTMLElement {
  const rows = document.querySelectorAll<HTMLElement>('#stats [data-attr]');
  const row = [...rows].find((r) => r.querySelector('.attr-label')?.firstChild?.textContent === label);
  if (!row) throw new Error(`lab: ui: attrsLive: no "${label}" row`);
  return row;
}

/** What a row shows: its value, its value's tone (up, down or none) and the skills by its label. */
function shownIn(label: string): { text: string; tone: string; skills: string[] } {
  const row = rowOf(label);
  const value = row.querySelector('b')!;
  const skills = [...row.querySelectorAll<HTMLElement>('.attr-skill')].map((icon) => icon.dataset.impl ?? '');
  return { text: value.textContent ?? '', tone: value.className, skills };
}

/** The hero at a full Frenzy (or a stack short) and healed `HEAL` a second, held there while pictured. */
function hold(frenzy: number, heal: boolean): void {
  const hero = G.player;
  const thread = mage.skills.find((skill) => skill.impl === 'lifethread');
  if (!thread) throw new Error('lab: ui: attrsLive: the mage has no Lifethread');
  hero.frenzy = frenzy;
  // (its decay's wait and the heal held off past the picture: the frames between would let both go)
  hero.frenzyAt = G.time + 1e4;
  hero.healIn = heal ? { rate: HEAL, at: G.time + 1e4, def: thread } : null;
  updateAttributes();
}

/** Each row the state looks at against what it must show. */
function judge(canary: boolean): Found {
  const regen = shownIn('Health regeneration');
  const haste = shownIn('Casting speed');
  const armor = shownIn('Physical reduction');
  const wanted = `${(G.player.stats.lifeRegen * (1 + FRENZY.regen) + HEAL).toFixed(1)} / s`;
  const lines = [
    `  Health regeneration ${regen.text} (${regen.tone || 'plain'}; ${regen.skills.join(', ') || 'no skills'})`,
    `  Casting speed ${haste.text} (${haste.tone || 'plain'})`,
    `  Physical reduction ${armor.text} (${armor.tone || 'plain'})`,
  ];
  const problems: string[] = [];
  const say = (problem: string): number => problems.push(`attrsLive: ${problem}${canary ? ` (${PLANT})` : ''}`);
  if (regen.text !== wanted || regen.tone !== 'up') {
    say(`Health regeneration reads ${regen.text}, not ${wanted} in green`);
  }
  if (!regen.skills.includes('savageFists') || !regen.skills.includes('lifethread')) {
    say(`Health regeneration's skills are ${regen.skills.join(', ') || 'none'}, not Savage Fists and Lifethread`);
  }
  if (haste.tone !== 'up') say(`Casting speed isn't green at a full Frenzy (${haste.text})`);
  if (armor.tone !== 'down') say(`Physical reduction isn't red at a full Frenzy (${armor.text})`);
  return { lines, problems };
}

const STATE: Steps = {
  order: 25,
  open() {
    if (G.player.cls.id !== 'warrior') throw new Error('lab: ui: attrsLive needs --class warrior');
    const hero = G.player;
    kept = { frenzy: hero.frenzy, frenzyAt: hero.frenzyAt, healIn: hero.healIn };
    showPanels('inventory');
    document.querySelector<HTMLElement>('.menu-right .tab[data-tab="attrs"]')!.click();
    hold(FRENZY.cap, true);
  },
  close() {
    if (kept) Object.assign(G.player, kept);
    kept = null;
    updateAttributes();
    document.querySelector<HTMLElement>('.menu-right .tab[data-tab="gear"], .menu-right .tab')!.click();
    panelsBack();
  },
  check(canary): Found {
    if (canary) hold(FRENZY.cap - 1, false);
    return judge(canary);
  },
  canary: caught({ name: PLANT, what: PLANT }),
};
export default STATE;
