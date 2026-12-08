// tools/lab ui `statusMany` and `statusManyTouch`: the status row with every effect a hero can have at once (from
// play: "status effects dont fit on the new skills bar"): three vines, the Rootmother's cage, a stun, a seize, a
// broken guard, a crowd's drag, a chill, a daze, a ward, Unchained, a heal coming in and the two beers: thirteen icons,
// where `status` shows three. The row must stay in the window, in lines of whole icons, and clear of everything the HUD
// draws round it (the bars and the hotbar where the engine draws them, the Frenzy, the minimap's column, the touch
// controls, the chat), what hinders him in the line nearest the bars, and on a desktop stand in the window's bottom
// left corner, two across, where the bar leaves the corner the room (from the owner: "lets try showing status
// effects in 2 columns in bottom left corner"), else start over the health's side of the bottom bar as it's drawn (a
// narrow window's orb alone). Its canaries stand the row on the bars, stack its lines the other way and move it out
// of its place (off the bar's end; six across in the corner). `statusManyChat` has the co-op chat's lines beside it.
import { G } from '../../../src/state';
import { heroHolds } from '../../../src/entities/heroHolds';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { frenzyCap } from '../../../src/combat/frenzy';
import { foxBoost } from '../../../src/game/aleBoost';
import type { HealIn, Player } from '../../../src/entities/player';
import type { SkillDef } from '../../../src/types';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';
import { boxOf, touchMode } from './uiTouch';
import { closeStatus, openStatus } from './uiStatus';
import { rowPlaced, type RowPlace } from './statusRowPlace';
// (as a namespace: an A/B's other tree may not have the plant, and a named import would stop the module loading)
import * as chatPanels from '../../../src/ui/chatPanels';

/** how long each timed effect is held on him while pictured (s of the game's time) */
const HELD_S = 30;
/** the share of his pace the planted crowd leaves him */
const DRAG = 0.7;
/** the effects planted, as the row must show them, in its order */
const WANTED = ['vines', 'caged', 'stunned', 'seized', 'guardBroken', 'hemmed', 'chilled', 'dazed', 'ward',
  'unchained', 'mending', 'ale', 'foxrun'];
/** the canary's plants */
export const MANY_CANARIES: Planted[] = [
  { name: 'the row on the bars', what: 'the row stood on the bars' },
  { name: 'the lines turned over', what: 'the lines of the row stacked the other way' },
  { name: 'the row out of its place', what: 'the row moved left off the bar\'s end, or six across in the corner' },
];
/** the touch row's: it stands under its bars at the screen's top by the stylesheet alone, so nothing moves it off */
export const MANY_TOUCH_CANARIES: Planted[] = MANY_CANARIES.slice(0, 2);
/** how far the canary moves the row (css px): down onto the bar under it, up onto the bars over it on touch */
const CANARY_DOWN = 60;
/** how far the canary moves a desktop's row left (css px): past the bar's left end at every screen */
const CANARY_LEFT = 200;
/** how far it moves a corner's row right, a share of the window's width: onto the bar beside it */
const CANARY_RIGHT = 0.25;
/** the corner's row as wide as the row over the bar (css px before the HUD's scale): six across */
const CANARY_WIDE = '240px';

/** the hero's timed effects the state holds on him */
type Timed = 'stunnedUntil' | 'seizedUntil' | 'guardBroken' | 'chilledUntil' | 'heldUntil' | 'unchainedUntil';

/** what the state put on the hero, taken off as it closes */
interface Kept {
  caged: typeof heroHolds.caged;
  drag: number;
  until: Record<Timed, number>;
  heldFrozen: boolean;
  frenzy: number;
  fox: number;
  builder: Builder | null;
  hold(): void;
}
/** the skill of his bar made a Frenzy builder for the state, and what it built before */
interface Builder { def: SkillDef; built: number | undefined }
let kept: Kept | null = null;

/** A heal coming in on `hero` from himself, given again each frame it's held. */
function healIn(hero: Player): HealIn | null {
  const def = hero.skillAt(SKILL_KEYS[0])?.def;
  return def ? { rate: 1, took: false, at: G.time, def } : null;
}

/** The Frenzy's pips shown over the keys as the fists' bar shows them, which the lab's armed warrior's bar doesn't:
 *  his first key's skill builds Frenzy while the state holds (no blow lands in it). Null for a hero with no skill. */
function showFrenzy(hero: Player): Builder | null {
  const def = hero.skillAt(SKILL_KEYS[0])?.def;
  if (!def) return null;
  const builder = { def, built: def.frenzy };
  def.frenzy = def.frenzy || 1;
  return builder;
}

/** The skill `builder` made a Frenzy builder as it was. */
function unshowFrenzy(builder: Builder | null): void {
  if (!builder) return;
  if (builder.built === undefined) delete builder.def.frenzy;
  else builder.def.frenzy = builder.built;
}

/** Every effect held on `hero` for this frame: the timed ones till `HELD_S` on, the rest as they stand. */
function holdAll(hero: Player): void {
  const until = G.time + HELD_S;
  hero.stunnedUntil = until;
  hero.seizedUntil = until;
  hero.guardBroken = until;
  hero.chilledUntil = until;
  hero.heldUntil = until;
  hero.heldFrozen = false;
  hero.unchainedUntil = until;
  hero.drag = DRAG;
  // (every pip the Frenzy has under Unchained, lit: its widest over the keys)
  hero.frenzy = frenzyCap(hero);
  const heal = healIn(hero);
  if (heal) hero.healsIn.set(hero, heal);
}

/** The run's state: `status`'s own (the vines, the ward, the ale), and every other effect held on him each frame. */
export async function openStatusMany(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  await openStatus(lab, false);
  const hero = G.player;
  const hold = (): void => holdAll(hero);
  kept = {
    caged: heroHolds.caged,
    drag: hero.drag,
    until: {
      stunnedUntil: hero.stunnedUntil, seizedUntil: hero.seizedUntil, guardBroken: hero.guardBroken,
      chilledUntil: hero.chilledUntil, heldUntil: hero.heldUntil, unchainedUntil: hero.unchainedUntil,
    },
    heldFrozen: hero.heldFrozen,
    frenzy: hero.frenzy,
    fox: foxBoost.waves,
    builder: showFrenzy(hero),
    hold,
  };
  heroHolds.caged = () => true;
  foxBoost.waves = 3;
  lab.beforeFrame.push(hold);
  await lab.step(2);
}

/** The effects taken off the hero again, and `status`'s own with them. */
export async function closeStatusMany(lab: Lab): Promise<void> {
  const hero = G.player;
  if (kept) {
    const at = lab.beforeFrame.indexOf(kept.hold);
    if (at >= 0) lab.beforeFrame.splice(at, 1);
    heroHolds.caged = kept.caged;
    Object.assign(hero, kept.until);
    hero.heldFrozen = kept.heldFrozen;
    hero.drag = kept.drag;
    hero.frenzy = kept.frenzy;
    foxBoost.waves = kept.fox;
    unshowFrenzy(kept.builder);
    hero.healsIn.delete(hero);
  }
  kept = null;
  await closeStatus(lab);
}

/** The ids the row shows now, in its order. */
function shownIds(): string[] {
  const icons = document.querySelectorAll<HTMLElement>('#buffs > .status');
  return [...icons].map((icon) => icon.dataset.status ?? '');
}

/** A place's line of the report. */
function placeLine(place: RowPlace): string {
  const size = `${Math.round(place.row.width)}x${Math.round(place.row.height)}`;
  const at = `${Math.round(place.row.left)},${Math.round(place.row.top)}`;
  const where = place.corner ? ', in the corner' : '';
  const lines = `${place.lines} line(s) of ${place.across} at most`;
  return `  row ${at} ${size}: ${place.icons} icons in ${lines}, ${place.side.toFixed(0)} px each${where}`;
}

/** The row read with `style` set on it, each fault said with `tag` after it; the row put back as it was. */
async function plantedRead(
  lab: Lab, touch: boolean, style: Partial<CSSStyleDeclaration>, say: (problem: string) => void, tag: string,
): Promise<void> {
  const row = document.getElementById('buffs')!;
  const was = row.style.cssText;
  Object.assign(row.style, style);
  await lab.step(2);
  rowPlaced(touch, (problem) => say(`${problem} (${tag} planted)`));
  row.style.cssText = was;
  await lab.step(2);
}

/** The row with every effect on him read against the window and what's drawn round it; with the canary, again with
 *  the row moved onto the bars, and with its lines stacked the other way. */
export async function statusManyShown(canary: boolean, touch: boolean, lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const say = (problem: string): number => problems.push(`statusMany: ${problem}`);
  const shown = shownIds();
  if (shown.join() !== WANTED.join()) say(`the row shows ${shown.join(', ') || 'nothing'}, not ${WANTED.join(', ')}`);
  const place = rowPlaced(touch, say);
  const lines = [`  the row: ${shown.length} effects (${shown.join(', ')})`];
  if (place) lines.push(placeLine(place));
  const pips = boxOf('#frenzy');
  const pipsWide = pips ? `${Math.round(pips.width)} px wide over the keys` : 'not shown';
  lines.push(`  the Frenzy's pips: ${pipsWide}`);
  if (canary) {
    const corner = !!place?.corner;
    const aside = Math.round(innerWidth * CANARY_RIGHT);
    const onBars = { translate: corner ? `${aside}px 0` : `0 ${touch ? -CANARY_DOWN : CANARY_DOWN}px` };
    await plantedRead(lab, touch, onBars, say, MANY_CANARIES[0].name);
    const turned = { flexWrap: touch ? 'wrap-reverse' : 'wrap' };
    await plantedRead(lab, touch, turned, say, MANY_CANARIES[1].name);
    const offBar = corner ? { maxWidth: CANARY_WIDE } : { translate: `${-CANARY_LEFT}px 0` };
    if (!touch) await plantedRead(lab, touch, offBar, say, MANY_CANARIES[2].name);
  }
  return { lines, problems };
}

/** `statusManyChat`'s canary's plant */
export const STATUS_CHAT_CANARY: Planted = {
  name: 'the row on the chat',
  what: 'the row moved onto the chat\'s lines',
};

/** The row with every effect on him and the co-op chat's lines shown: no icon on the chat (nor on anything else
 *  `rowPlaced` reads); with the canary, again with the row moved over to where the chat's lines start and the chat
 *  no longer kept clear of it (`CHAT_ROW` in ui/chatPanels.ts, where the tree has it): kept clear, the chat
 *  moved with the row, and the plant went unseen on a phone (832x384). */
export async function statusChatShown(canary: boolean, lab: Lab, touch = false): Promise<Found> {
  const problems: string[] = [];
  const say = (problem: string): number => problems.push(`statusManyChat: ${problem}`);
  const chat = boxOf('#chat');
  if (!chat) say('the chat isn\'t shown');
  const place = rowPlaced(touch, say);
  const lines = place ? [placeLine(place)] : [];
  if (chat) lines.push(`  the chat: ${Math.round(chat.width)}x${Math.round(chat.height)} at ${Math.round(chat.left)}`);
  if (canary && chat && place) {
    const across = Math.round(chat.left - place.row.left);
    const up = Math.round(chat.bottom - place.row.bottom);
    const onChat = { translate: `${across}px ${up}px` };
    const plant = (chatPanels as { CHAT_ROW?: { keptClear: boolean } }).CHAT_ROW;
    if (plant) plant.keptClear = false;
    await plantedRead(lab, touch, onChat, say, STATUS_CHAT_CANARY.name);
    if (plant) plant.keptClear = true;
  }
  return { lines, problems };
}
