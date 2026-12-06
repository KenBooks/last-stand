// tools/lab ui `storesExchange` and `storesExchangeTouch`: an item of the stash exchanged with one of a full inventory
// at the chest (#1144, from play: "Dragging from stash to inventory"). Both stores are full (40 each), so a move
// can't be made; an item let go onto an item of the other store must take its place, the other going where the first
// was, neither store's count changed. With the mouse it's a drag from the stash onto an inventory item, as a mouse
// drags (the kit forwards it as HTML's drag and drop: `ui/kit/forward.ts`); on touch, a tap opening the item's sheet,
// its Exchange with inventory, and a tap on the inventory's item. Their canary turns the exchange off
// (`STORE_EXCHANGE.on`), which each must find.
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { RARITIES, SLOTS } from '../../../src/data/items';
import { makeItem } from '../../../src/loot/items';
import { storeOf } from '../../../src/loot/profile';
import { panelsOpen, renderMenu, STORE_EXCHANGE } from '../../../src/ui/menus';
import { hideTooltip } from '../../../src/ui/tooltip';
import { showPanels, panelsBack } from './lobbyPanels';
import { boxOf, middleOf, seenOf, type Lab, type PagePoint } from './lab';
import { asked, type Found } from './uiKit';
import type { Item } from '../../../src/types';

/** the canary's plant, named in the problem it must cause */
export const EXCHANGE_PLANT = { name: 'lab-canary-no-exchange', what: 'the exchange turned off' };
/** frames run after a press, a tap or a move, for the page and the kit to follow it */
const FOLLOW_FRAMES = 3;
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of the panels) */
const TAP_AT = { x: 0.62, y: 0.15 };
/** the steps a drag is moved in, from the stash's item to the inventory's (a browser's drag starts past 4 px) */
const DRAG_STEPS = 6;
/** how far a drawn title may stand past its panel (css px): a rounding of the zoomed panel */
const TITLE_SLACK = 1.5;

/** the hero's own stores, kept while the state's are shown */
let kept: { inventory: Item[]; stash: Item[] } | null = null;
/** whether the lobby's rail was turned to the gear (a short screen shows one panel at a time) */
let railTurned = false;

/** `count` items, every slot and rarity among them, ids marked as the state's. */
function stocked(count: number, tag: string): Item[] {
  return Array.from({ length: count }, (_, index) => ({
    ...makeItem({ slot: SLOTS[index % SLOTS.length], rarity: RARITIES[index % RARITIES.length].id, cls: G.player.cls }),
    id: `lab-${tag}-${index}`,
  }));
}

/** The first item's cell drawn in `store`'s grid. */
function firstCell(store: 'inventory' | 'stash'): HTMLElement {
  const cell = document.querySelector<HTMLElement>(`#${store} .sitem[data-item]`);
  if (!cell) throw new Error(`lab: ui: exchange: no item in the ${store}`);
  return cell;
}

/** Both stores filled to their size and shown at the chest, a finger's tap first where `touch` (touch mode). */
export async function openExchange(lab: Lab, touch: boolean): Promise<void> {
  const profile = G.profile;
  kept = { inventory: profile.inventory, stash: profile.stash };
  profile.inventory = stocked(RUN.stores.inventory, 'carried');
  profile.stash = stocked(RUN.stores.stash, 'kept');
  renderMenu();
  if (touch) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(FOLLOW_FRAMES);
    if (!document.body.classList.contains('touch')) throw new Error('lab: ui: the tap left the page out of touch mode');
    // (a tap on the ground walks him there: let walk, he left the chest mid-exchange and its stash was put away)
    G.player.walkTo = null;
  }
  await showPanels(lab, 'chest');
  // (seen as the kit draws it: the page's own, out of sight, is always "visible")
  const inventory = document.getElementById('inventory');
  railTurned = !inventory || !seenOf(inventory);
  const gearTab = document.querySelector<HTMLElement>('#lobby-rail [data-lt="gear"]');
  if (railTurned && gearTab) {
    if (touch) await lab.tap(middleOf(gearTab));
    else await lab.clickOn(gearTab);
  }
  await lab.step(FOLLOW_FRAMES);
}

/** The hero's own stores back, the sheet put away, the rail turned back, the mouse moved (out of touch mode). */
export async function closeExchange(lab: Lab): Promise<void> {
  STORE_EXCHANGE.on = true;
  picked = null;
  document.getElementById('item-sheet')?.classList.add('hidden');
  hideTooltip();
  if (kept) Object.assign(G.profile, kept);
  kept = null;
  renderMenu();
  if (railTurned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
  railTurned = false;
  panelsBack();
  await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 2 });
  await lab.mouseTo({ x: innerWidth / 2 + 1, y: innerHeight / 2 });
  await lab.step(FOLLOW_FRAMES);
}

/** The mouse pressed at `from`, moved in steps to `to` with the frames between, and let go there. */
async function dragTo(lab: Lab, from: PagePoint, to: PagePoint): Promise<void> {
  await lab.mouseDown(from);
  await lab.step(1);
  for (let step = 1; step <= DRAG_STEPS; step++) {
    const share = step / DRAG_STEPS;
    await lab.mouseTo({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    await lab.step(1);
  }
  await lab.mouseUp(to);
  await lab.step(FOLLOW_FRAMES);
}

/** Where the two items stand after the exchange, the stores' counts, and the problems if they weren't exchanged. */
function judged(how: string, kept: string, carried: string, canary: boolean): Found {
  const profile = G.profile;
  const counts = `${profile.inventory.length}/${profile.stash.length}`;
  const keptNow = storeOf(profile, kept);
  const carriedNow = storeOf(profile, carried);
  const lines = [`  exchange: ${how}: the stash's item in the ${keptNow}, the inventory's in the ${carriedNow}, `
    + `${counts} after`];
  const problems: string[] = [];
  const mark = canary ? ` (${EXCHANGE_PLANT.name})` : '';
  if (keptNow !== 'inventory' || carriedNow !== 'stash') {
    problems.push(`exchange: ${how} onto a full inventory exchanged nothing (the stash's item in the ${keptNow}, `
      + `the inventory's in the ${carriedNow})${mark}`);
  }
  if (counts !== `${RUN.stores.inventory}/${RUN.stores.stash}`) {
    problems.push(`exchange: ${how} changed the stores' counts (${counts})`);
  }
  return { lines, problems };
}

/** The stash's first item dragged by the mouse onto the inventory's first. */
export async function exchangeByDrag(canary: boolean, lab: Lab): Promise<Found> {
  STORE_EXCHANGE.on = !canary;
  const from = firstCell('stash');
  const onto = firstCell('inventory');
  const kept = from.dataset.item!;
  const carried = onto.dataset.item!;
  await dragTo(lab, middleOf(from), middleOf(onto));
  return judged('a drag', kept, carried, canary);
}

/** The inventory's title, asking for a tap, drawn inside the bag's panel: its words longer, they ran past its edge. */
function titleProblems(): string[] {
  const title = document.getElementById('inventory-count');
  const panel = document.querySelector('.menu-right');
  if (!title || !panel) return ['exchange: no inventory title or bag panel to read'];
  const box = boxOf(title);
  const room = boxOf(panel);
  if (box.right <= room.right + TITLE_SLACK && box.left >= room.left - TITLE_SLACK) return [];
  return [`exchange: the inventory's title is drawn past the panel (${box.left.toFixed(0)} to `
    + `${box.right.toFixed(0)} px across, the panel ${room.left.toFixed(0)} to ${room.right.toFixed(0)})`];
}

/** what the touch pick found as the state opened, judged in its check: the item picked, and the problems */
let picked: { kept: string; asking: string; problems: string[]; steps: string[] } | null = null;

/** Where the hero stands and which panels are open, for a step's line. */
function standing(): string {
  const at = G.player.pos;
  const to = G.player.walkTo;
  const walking = to ? `walking to ${to.x.toFixed(2)},${to.z.toFixed(2)}` : 'standing';
  return `the hero at ${at.x.toFixed(2)},${at.z.toFixed(2)} ${walking}, the panels ${panelsOpen() ?? 'none'}`;
}

/** The stash's first item tapped and its sheet's Exchange with inventory tapped: the state's picture shows it picked,
 *  the inventory's title asking for a tap. The exchange is turned off for the canary first. */
export async function pickByTouch(lab: Lab): Promise<void> {
  STORE_EXCHANGE.on = !asked.canary;
  const steps = [`opened: ${standing()}`];
  const from = firstCell('stash');
  const kept = from.dataset.item!;
  await lab.tap(middleOf(from));
  steps.push(`the stash's item tapped: ${standing()}`);
  await lab.step(FOLLOW_FRAMES);
  const sheet = document.getElementById('item-sheet')!;
  const button = sheet.querySelector<HTMLButtonElement>('.is-move')!;
  if (sheet.classList.contains('hidden')) throw new Error('lab: ui: exchange: the tap opened no sheet');
  const problems: string[] = [];
  const said = button.textContent ?? '';
  if (button.disabled || !said.startsWith('Exchange')) {
    problems.push(`exchange: the sheet offers "${said}"${button.disabled ? ', off' : ''}, not the exchange`);
  }
  await lab.tap(middleOf(button));
  await lab.step(FOLLOW_FRAMES);
  steps.push(`Exchange tapped: ${standing()}`);
  const asking = document.getElementById('inventory-count')?.textContent ?? '';
  if (!asking.includes('tap to exchange')) problems.push('exchange: the inventory\'s title never asked for a tap');
  problems.push(...titleProblems());
  if (!from.classList.contains('exchanging')) problems.push('exchange: the picked item isn\'t marked');
  picked = { kept, asking, problems, steps };
}

/** The inventory's first item tapped after the pick (`pickByTouch`): the two exchanged, no sheet opened. */
export async function exchangeByTouch(canary: boolean, lab: Lab): Promise<Found> {
  if (!picked) throw new Error('lab: ui: exchange: nothing was picked as the state opened');
  const { kept, asking, problems, steps } = picked;
  steps.push(`checked: ${standing()}`);
  picked = null;
  const onto = firstCell('inventory');
  const carried = onto.dataset.item!;
  await lab.tap(middleOf(onto));
  await lab.step(FOLLOW_FRAMES);
  const found = judged('a tap', kept, carried, canary);
  found.lines.push(`  exchange: the inventory's title asked "${asking.trim()}"`);
  if (found.problems.length) found.lines.push(...steps.map((step) => `  exchange: ${step}`));
  if (!document.getElementById('item-sheet')!.classList.contains('hidden')) {
    problems.push('exchange: the inventory\'s tap opened its sheet');
  }
  found.problems.push(...problems);
  return found;
}
