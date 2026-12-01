// `lab ui`'s `attrsLive` state (`../uiKit.ts` `Steps`): the inventory's Attributes tab with the warrior at a full
// Frenzy and a Lifethread heal coming in (from play: "attributes should display modified health regen and other params
// from skills... value should be displayed in green color if modified by skill"). Health regeneration must read twice
// his gear's and the heal on top, in green, Savage Fists' and Lifethread's icons by it; casting speed green; physical
// reduction red. The heal is the game's own beam held on him (`../uiThread.ts`; set on him by the lab, it passed while
// the game recorded none at his most Health: `attrsHealed`). Its canary leaves the Frenzy a stack short and no heal
// coming in, which must be found.
import { G } from '../../../../src/state';
import { FRENZY } from '../../../../src/data/balance';
import { updateAttributes } from '../../../../src/ui/attributes';
import { showPanels, panelsBack } from '../lobbyPanels';
import { shownIn } from '../uiAttrsRows';
import { beginThread, endThread, threadRate, type Thread } from '../uiThread';
import { caught, type Found, type Steps } from '../uiKit';

/** what the state holds of the hero's, put back as it closes, and the beam held on him */
let kept: { frenzy: number; frenzyAt: number; life: number } | null = null;
let thread: Thread | null = null;
/** the canary's plant, named in the problem it must cause */
const PLANT = 'a Frenzy a stack short of full';

/** The hero at a full Frenzy (or a stack short) at his most Health, and healed by a beam or not. */
function hold(frenzy: number, heal: boolean): void {
  const hero = G.player;
  hero.frenzy = frenzy;
  // (its decay's wait held off past the picture: the frames between would let it go)
  hero.frenzyAt = G.time + 1e4;
  hero.life = hero.stats.maxLife;
  if (thread) endThread(thread);
  thread = null;
  hero.healsIn?.clear();
  if (heal) thread = beginThread();
  updateAttributes();
}

/** Each row the state looks at against what it must show. */
function judge(canary: boolean): Found {
  const regen = shownIn('Health regeneration');
  const haste = shownIn('Casting speed');
  const armor = shownIn('Physical reduction');
  const wanted = `${(G.player.stats.lifeRegen * (1 + FRENZY.regen) + threadRate()).toFixed(1)} / s`;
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
  async open(lab) {
    if (G.player.cls.id !== 'warrior') throw new Error('lab: ui: attrsLive needs --class warrior');
    const hero = G.player;
    kept = { frenzy: hero.frenzy, frenzyAt: hero.frenzyAt, life: hero.life };
    await showPanels(lab, 'inventory');
    document.querySelector<HTMLElement>('.menu-right .tab[data-tab="attrs"]')!.click();
    hold(FRENZY.cap, true);
  },
  close() {
    if (thread) endThread(thread);
    thread = null;
    G.player.healsIn?.clear();
    if (kept) Object.assign(G.player, kept);
    kept = null;
    updateAttributes();
    document.querySelector<HTMLElement>('.menu-right .tab[data-tab="gear"], .menu-right .tab')!.click();
    panelsBack();
  },
  check(canary): Found {
    hold(canary ? FRENZY.cap - 1 : FRENZY.cap, !canary);
    return judge(canary);
  },
  canary: caught({ name: PLANT, what: PLANT }),
};
export default STATE;
