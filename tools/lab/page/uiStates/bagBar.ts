// `lab ui`'s `bagBar` state (`../uiKit.ts` `Steps`): the bag open on a desktop, where the run's bottom bar is its skill
// bar (ui/loadoutEditor.ts; from play: "lets show hp bar and energy bar in inventory mode as well.. basically show
// this, but add an arrow to expand skill customization... and when that is opened... push the frenzy bar above it...
// so we dont need separate skill bar", and "add glow animation effect on the opening chevron... it should glow/pulse
// while inventory is open"). The warrior with empty hands and a full Frenzy: the bar must stand clear of the bag's
// panel, the loadout's own row hidden, the chevron's glow pulsing while the book is shut and still once it's open, the
// book over the keys and the Frenzy's pips over the book, and a key clicked then a skill clicked must bind it. Its
// canary moves the pips down into the book, which must be found. Not on touch or a short screen, where the loadout's
// panel keeps its own row: the canary is planted, and looked for, only where the bar is the bag's (`barLayout`; looked
// for at 832x384 too, it went unseen there). Every box is read where it's drawn (`boxOf`, `seenOf`): the engine
// draws the bar, the book and the bag's panel, the page's kept out of sight.
import { G } from '../../../../src/state';
import { FRENZY } from '../../../../src/data/balance';
import { SKILL_KEYS } from '../../../../src/loot/loadout';
import { barLayout } from '../../../../src/ui/menus';
import { showPanels, panelsBack } from '../lobbyPanels';
import { plantsCaught, type Found, type Steps } from '../uiKit';
import { boxOf as drawnBoxOf, seenOf, type Lab } from '../lab';
import { plantLayout } from '../kitPlant';
import type { HeldStyle, SkillKey } from '../../../../src/types';

/** the canary's plant, named in the problem it must cause */
const PLANT = 'the Frenzy under the book';
/** how far the canary moves the Frenzy's pips down (css px): into the book under them */
const PLANT_DOWN = 40;
/** the canary's plant taken away, while it's planted */
let unplant: (() => Promise<void>) | null = null;
/** the key the check binds, and the skill it puts there (Wrath, from Bloodrush's key) */
const BOUND: SkillKey = '2';
const BOUND_SKILL = 'wrath';
/** what the state changed of the hero's, put back as it closes */
let kept: { style: HeldStyle | null; frenzy: number; frenzyAt: number; loadout: Record<string, string | null> } | null =
  null;

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: bagBar: no ${selector}`);
  return found;
};
const boxOf = (selector: string): DOMRect => drawnBoxOf(element(selector));

/** Whether the chevron beckons: its glow (its `::after`) set to pulse, or with reduced motion (as the lab's page has
 *  it) lit and still. Read off its style: the lab's clock runs no CSS animation of the browser's. */
function pulsing(): boolean {
  const glow = getComputedStyle(element('#bb-toggle'), '::after');
  if (glow.animationName === 'bb-beckon') return true;
  return matchMedia('(prefers-reduced-motion: reduce)').matches && Number(glow.opacity) >= 0.5;
}

/** A few of the game's frames, so the lobby lays the bar out as its frame does (`syncPractice` in main.ts). */
async function frames(lab: Lab): Promise<void> {
  await lab.step(3);
}

/** The painted icons of the bar and the book decoded, on the browser's own time (the lab's clock stands still), so
 *  the picture shows them: taken at once, the keys bound by the state were empty frames. */
async function iconsDecoded(): Promise<void> {
  const icons = document.querySelectorAll<HTMLElement>('#hotbar .icon.art, #spellbook .icon.art');
  const urls = [...icons].map((icon) => /url\("?([^")]+)"?\)/.exec(icon.style.backgroundImage)?.[1]).filter(Boolean);
  await Promise.all(urls.map((url) => {
    const image = new Image();
    image.src = url!;
    return image.decode().catch(() => undefined);
  }));
}

/** The chevron's glow while the book is shut, the book opened by it, and a key bound through the bar. */
async function play(lab: Lab): Promise<{ shutPulsing: boolean; bound: string | null }> {
  const shutPulsing = pulsing();
  element('#bb-toggle').click();
  await frames(lab);
  const key = element('#hotbar').children[SKILL_KEYS.indexOf(BOUND)] as HTMLElement;
  key.click();
  const skill = [...document.querySelectorAll<HTMLElement>('#spellbook .slot')]
    .find((slot) => slot.dataset.impl === BOUND_SKILL);
  skill?.click();
  await frames(lab);
  await iconsDecoded();
  await frames(lab);
  return { shutPulsing, bound: G.player.loadout[BOUND] ?? null };
}

let played: { shutPulsing: boolean; bound: string | null } | null = null;

const STATE: Steps = {
  order: 26,
  async open(lab) {
    if (G.player.cls.id !== 'warrior') throw new Error('lab: ui: bagBar needs --class warrior');
    const hero = G.player;
    kept = { style: hero.weaponStyle, frenzy: hero.frenzy, frenzyAt: hero.frenzyAt, loadout: { ...hero.loadout } };
    lab.wield({ gear: 'bare' });
    await showPanels(lab, 'inventory');
    hero.frenzy = FRENZY.cap;
    hero.frenzyAt = G.time + 1e4;
    await frames(lab);
    played = barLayout() ? await play(lab) : null;
  },
  async pictures(lab) {
    if (!played) return [];
    const button = element('#bb-toggle');
    button.click();
    try {
      await frames(lab);
      if (seenOf(element('#lo-book'))) throw new Error('bagBar: the chevron did not shut the book');
      return [await lab.screen('bagBarClosed', ['the clasp with available skills collapsed'])];
    } finally {
      button.click();
      await frames(lab);
    }
  },
  async close(lab) {
    if (played) element('#bb-toggle').click();
    const hero = G.player;
    if (kept) {
      for (const key of SKILL_KEYS) hero.bind(key, kept.loadout[key] ?? null);
      hero.frenzy = kept.frenzy;
      hero.frenzyAt = kept.frenzyAt;
      if (kept.style) lab.wield({ gear: kept.style });
    }
    kept = null;
    await unplant?.();
    unplant = null;
    panelsBack();
    await frames(lab);
  },
  async check(canary, lab): Promise<Found> {
    if (canary && barLayout()) {
      unplant = await plantLayout(lab, element('#frenzy'), { down: PLANT_DOWN });
    }
    const problems: string[] = [];
    const say = (problem: string): number => problems.push(`bagBar: ${problem}${canary ? ` (${PLANT})` : ''}`);
    // (touch, or a short or upright screen's one panel at a time: the loadout's panel keeps its own row, no bar)
    if (!barLayout()) {
      if (element('#hud').classList.contains('bag')) say('the HUD is the bag\'s where the panel keeps its own row');
      if (element('#lo-book').closest('#hud')) say('the book is over the HUD\'s bar where the panel keeps its own row');
      return { lines: ['  one panel at a time: the loadout\'s own row, no bar'], problems };
    }
    if (!element('#hud').classList.contains('bag')) say('the HUD isn\'t the bag\'s (#hud.bag)');
    const bar = boxOf('#bottombar');
    const panel = boxOf('.menu-right');
    const into = bar.right - panel.left;
    if (into > 0.5) say(`the bar reaches ${into.toFixed(1)} px into the bag's panel`);
    if (bar.left < -0.5) say(`the bar starts ${(-bar.left).toFixed(1)} px off the window's left`);
    if (seenOf(element('#loadout'))) say('the loadout\'s own row still shows beside the bar');
    const frenzy = boxOf('#frenzy');
    const book = boxOf('#lo-book');
    const keys = boxOf('#hotbar');
    const keyBox = (key: SkillKey) => drawnBoxOf(element('#hotbar').children[SKILL_KEYS.indexOf(key)]);
    const last = keyBox('4'), potion = keyBox('q'), toggle = boxOf('#bb-toggle');
    if (!toggle.width || !last.width || !potion.width || toggle.left < last.right || toggle.right > potion.left) {
      say('the clasp must sit between 4 and Q with both slots clear');
    }
    if (!seenOf(element('#lo-book'))) say('the chevron opened no book');
    if (book.bottom > keys.top + 0.5) say('the book lies over the keys');
    const under = frenzy.bottom - book.top;
    if (under > 0.5) say(`the Frenzy's pips lie ${under.toFixed(1)} px into the book`);
    if (!played?.shutPulsing) say('the chevron\'s glow doesn\'t pulse while the book is shut');
    if (pulsing()) say('the chevron\'s glow still pulses with the book open');
    if (played?.bound !== BOUND_SKILL) say(`key ${BOUND} clicked, then Wrath: bound to ${played?.bound}`);
    const lines = [
      `  bar ${bar.left.toFixed(0)}..${bar.right.toFixed(0)} px, the panel from ${panel.left.toFixed(0)}`,
      `  Frenzy ${frenzy.top.toFixed(0)}..${frenzy.bottom.toFixed(0)}, `
        + `book ${book.top.toFixed(0)}..${book.bottom.toFixed(0)}, keys from ${keys.top.toFixed(0)}`,
      `  chevron pulsing shut: ${played?.shutPulsing}, open: ${pulsing()}; key ${BOUND} bound to ${played?.bound}`,
    ];
    return { lines, problems };
  },
  canary: (found, state) => plantsCaught(found, state, barLayout() ? [{ name: PLANT, what: PLANT }] : []),
};
export default STATE;
