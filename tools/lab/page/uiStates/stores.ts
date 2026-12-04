// `lab ui`'s `stores` state (`../uiKit.ts` `Steps`): the inventory and the stash at the village's chest, both nearly
// full (40 carried, 39 in the chest: the most a layout holds), as the owner asked for them: "lets have inventory AND
// stash, 40 slots each". Both grids must be drawn inside the bag's panel at every screen, neither on the other, each
// at least a row of cells tall; by I alone the stash must not show; and a right-click at the chest must move an item
// from the inventory to the stash and back. Its canary pushes the stash's grid down out of the panel, which must be
// found. Every box is read where it's drawn (`boxOf`, `seenOf`): the engine draws the panel, the page's out of sight.
import { G } from '../../../../src/state';
import { RUN } from '../../../../src/data/balance';
import { RARITIES, SLOTS } from '../../../../src/data/items';
import { makeItem } from '../../../../src/loot/items';
import { renderMenu } from '../../../../src/ui/menus';
import { showPanels, panelsBack } from '../lobbyPanels';
import { plantLayout } from '../kitPlant';
import { boxOf, seenOf, type Lab } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import type { Item } from '../../../../src/types';

/** the canary's plant, named in the problem it must cause */
const PLANT = { name: 'lab-canary-stash-out', what: 'the stash pushed down out of the panel' };
/** how far the canary pushes the stash's grid down (css px): past any screen's panel */
const PLANT_DOWN = 4000;
/** the least a cell may be drawn at (css px): collapsed, a grid laid out with no room shows none */
const CELL_LEAST = 16;
/** how far a drawn box may stand past its panel's (css px): a rounding of the zoomed panel */
const SLACK = 1.5;

/** the hero's own stores, kept while the state's are shown */
let kept: { inventory: Item[]; stash: Item[] } | null = null;
/** whether the lobby's rail was turned to the gear (a short screen shows one panel at a time) */
let railTurned = false;
/** the canary's plant taken away, while it's planted */
let unplant: (() => Promise<void>) | null = null;

/** `count` items, every slot and rarity among them, ids marked as the state's. */
function stocked(count: number, tag: string): Item[] {
  return Array.from({ length: count }, (_, index) => ({
    ...makeItem({ slot: SLOTS[index % SLOTS.length], rarity: RARITIES[index % RARITIES.length].id, cls: G.player.cls }),
    id: `lab-${tag}-${index}`,
  }));
}

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: stores: no ${selector}`);
  return found;
};

/** Whether `inner` is drawn within `outer`, up to `SLACK`. */
const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - SLACK
  && inner.right <= outer.right + SLACK && inner.top >= outer.top - SLACK && inner.bottom <= outer.bottom + SLACK;

/** A grid's problems where it's drawn: shown, inside the panel, its cells not collapsed and a row of them in view. */
function gridProblems(store: string, panel: DOMRect): string[] {
  const grid = element(`#${store}`);
  if (!seenOf(grid)) return [`${store}: its grid isn't drawn at the chest`];
  const box = boxOf(grid);
  const problems: string[] = [];
  if (!within(box, panel)) problems.push(`${store}: its grid is drawn outside the panel (${box.top.toFixed(0)} to `
    + `${box.bottom.toFixed(0)} px down, the panel ${panel.top.toFixed(0)} to ${panel.bottom.toFixed(0)})`);
  const first = grid.firstElementChild;
  const cell = first ? boxOf(first) : null;
  if (!cell || cell.width < CELL_LEAST || cell.height < CELL_LEAST) {
    problems.push(`${store}: its cells are drawn ${cell?.width.toFixed(0) ?? 0} px wide, under ${CELL_LEAST}`);
  } else if (box.height + SLACK < cell.height) {
    problems.push(`${store}: ${box.height.toFixed(0)} px tall, not a row of its ${cell.height.toFixed(0)} px cells`);
  }
  return problems;
}

/** A right-click on the first item of `from`'s grid, and the frames for the move to be drawn. */
async function rightClickFirst(lab: Lab, from: string): Promise<void> {
  const cell = element(`#${from}`).querySelector<HTMLElement>('.sitem[data-slot]');
  if (!cell) throw new Error(`lab: ui: stores: no item in the ${from} to right-click`);
  cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  await lab.step(3);
}

const STATE: Steps = {
  order: 31,
  async open(lab) {
    const p = G.profile;
    kept = { inventory: p.inventory, stash: p.stash };
    p.inventory = stocked(RUN.stores.inventory, 'carried');
    p.stash = stocked(RUN.stores.stash - 1, 'kept');
    renderMenu();
    await showPanels(lab, 'chest');
    railTurned = !element('#inventory').checkVisibility();
    const gearTab = document.querySelector('#lobby-rail [data-lt="gear"]');
    if (railTurned && gearTab) await lab.clickOn(gearTab);
    await lab.step(3);
  },
  async close(lab) {
    await unplant?.();
    unplant = null;
    if (kept) Object.assign(G.profile, kept);
    kept = null;
    renderMenu();
    if (railTurned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
    railTurned = false;
    panelsBack();
    await lab.step(3);
  },
  async check(canary, lab): Promise<Found> {
    if (canary) unplant = await plantLayout(lab, element('#stash'), { down: PLANT_DOWN });
    const lines: string[] = [];
    const problems: string[] = [];
    const panel = boxOf(element('.menu-right'));
    const drawn = [...gridProblems('inventory', panel), ...gridProblems('stash', panel)];
    const carried = boxOf(element('#inventory')), chest = boxOf(element('#stash'));
    if (carried.bottom > chest.top + SLACK && chest.bottom > carried.top + SLACK) {
      drawn.push('the inventory\'s grid and the stash\'s are drawn over each other');
    }
    problems.push(...drawn.map((problem) => `stores: ${problem}${canary ? ` (${PLANT.name})` : ''}`));
    lines.push(`  stores: the inventory ${carried.height.toFixed(0)} px tall, the stash ${chest.height.toFixed(0)}, `
      + `in a panel of ${panel.height.toFixed(0)}`);
    await unplant?.();
    unplant = null;
    // a right-click at the chest moves an item across and back
    const p = G.profile;
    await rightClickFirst(lab, 'inventory');
    const there = [p.inventory.length, p.stash.length];
    await rightClickFirst(lab, 'stash');
    const back = [p.inventory.length, p.stash.length];
    const carriedAtFirst = RUN.stores.inventory;
    const keptAtFirst = RUN.stores.stash - 1;
    lines.push(`  stores: right-clicked across ${there.join('/')}, and back ${back.join('/')}`);
    if (there[0] !== carriedAtFirst - 1 || there[1] !== keptAtFirst + 1) {
      problems.push(`stores: a right-click at the chest didn't move an item to the stash (${there.join('/')} after, `
        + `${carriedAtFirst}/${keptAtFirst} before)`);
    }
    if (back[0] !== carriedAtFirst || back[1] !== keptAtFirst) {
      problems.push(`stores: a right-click didn't move it back (${back.join('/')})`);
    }
    // by I alone: the inventory, no stash
    await showPanels(lab, 'inventory');
    await lab.step(3);
    if (seenOf(element('#stash'))) problems.push('stores: the stash shows by I, away from the chest');
    if (!seenOf(element('#inventory'))) problems.push('stores: the inventory doesn\'t show by I');
    await showPanels(lab, 'chest');
    await lab.step(3);
    return { lines, problems };
  },
  canary: caught(PLANT),
};
export default STATE;
