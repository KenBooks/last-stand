// `lab storecells`: each item of the inventory and the stash stays in the cell the player left it in (from the owner:
// "when moving items to inventory or stash, it sorts them by rarity.... it should not actually be sorted on every item
// moved"; "if some items need to go, other items stay in the same order they were placed"). At the chest, with both
// stores laid out in no rank's order, it moves an item each way as a player does (a mouse drag onto an empty cell of
// the stash; a Shift-right-click back into the inventory), loads the hero again, and banks spoils into two full
// stores; after each it reads both grids as drawn and checks every other item's cell is the one it had. The bank must
// still let go only the weakest of everything, its newcomer in the freed cell. `--canary` draws the grids sorted by
// rarity again, as before cells were kept (`STORE_CELLS.kept`), which the first move must catch. Then drags as a
// player rearranges: one inventory item onto another (the two swap cells), one onto an empty inventory cell, and a
// stash item onto an inventory item while the inventory has room (the two exchanged); while each is held the grid it
// goes to must be lit (`droppable`: the grid, not each cell; from the owner: "if every cell lights up, lets light up
// the container instead").
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { RARITIES, SLOTS } from '../../../src/data/items';
import { byValue, makeItem } from '../../../src/loot/items';
import { bankItems, loadProfile, saveProfile } from '../../../src/loot/profile';
import * as menus from '../../../src/ui/menus';
import { showPanels, panelsBack } from './lobbyPanels';
import { toLobby } from './hallMoves';
import { boxOf, middleOf, seenOf, type Clip, type Fixture, type Lab, type PagePoint, type Pictured, type Report } from './lab';
import type { Item, RarityId } from '../../../src/types';

export interface StoreCellsOptions {
  fixture: Fixture;
  /** Draw the grids sorted by rarity again, which the first move must catch. */
  canary: boolean;
}

type StoreName = 'inventory' | 'stash';
/** a grid as drawn: each cell's item id, or null (empty) */
type Grid = (string | null)[];

/** how many each store holds for the moves: room in both, so a move is a move, not an exchange */
const CARRIED = 30;
const STASHED = 20;
/** the inventory's cell whose item is dragged to the stash, and the stash's empty cell it's let go on */
const DRAGGED_CELL = 4;
const DROP_CELL = STASHED + 2;
/** the inventory's cell planted with the one item weaker than every other, which a bank into full stores lets go */
const WEAKEST_CELL = 18;
/** a drag within the inventory: the item in the first cell onto the item in the second, the two swapped */
const SWAPPED_CELLS = [0, 7] as const;
/** a drag within the inventory: the item in the first cell onto the empty second (the hole the drag to the stash
 *  left: a cell past the planted items is below the inventory's panel's fold, where its page box isn't drawn) */
const REPLACED_CELLS = [2, DRAGGED_CELL] as const;
/** a drag across: the stash's item in this cell onto the inventory's in the next, the two exchanged */
const EXCHANGED_CELLS = [5, 9] as const;
/** the stash's cell whose item is Shift-right-clicked back into the inventory */
const SENT_BACK_CELL = 3;
/** frames run after a press or a move, for the page and the kit to follow it */
const FOLLOW_FRAMES = 3;
/** the steps a drag is moved in (a browser's drag starts past 4 px) */
const DRAG_STEPS = 6;

/** The rarity of the `index`th planted item: every rarity, in no rank's order (a common often before a legendary). */
const rarityAt = (index: number): RarityId => RARITIES[(index * 3 + Math.floor(index / 7)) % RARITIES.length].id;

/** `count` items of the hero's class laid out as no rank would, ids marked as the store's. */
function planted(count: number, tag: string): Item[] {
  return Array.from({ length: count }, (_, index) => ({
    ...makeItem({ slot: SLOTS[index % SLOTS.length], rarity: rarityAt(index), cls: G.player.cls, ilvl: 5 }),
    id: `lab-cells-${tag}-${index}`,
  }));
}

/** `store`'s grid as drawn. */
function gridOf(store: StoreName): Grid {
  const cells = [...document.querySelectorAll<HTMLElement>(`#${store} .sitem`)];
  return cells.map((cell) => cell.dataset.item ?? null);
}

/** Both grids as drawn, the panels drawn again first. */
async function gridsNow(lab: Lab): Promise<Record<StoreName, Grid>> {
  menus.renderMenu(false);
  await lab.step(FOLLOW_FRAMES);
  return { inventory: gridOf('inventory'), stash: gridOf('stash') };
}

/** The ids that stood in a different cell after than before (`moved` aside: the item moved on purpose). */
function shifted(before: Grid, after: Grid, moved: ReadonlySet<string>): string[] {
  const wrong: string[] = [];
  before.forEach((id, at) => {
    if (id !== null && !moved.has(id) && after[at] !== id) wrong.push(`${id} from cell ${at} to ${after.indexOf(id)}`);
  });
  return wrong;
}

/** A problem naming what `step` moved that it shouldn't have, in each store; none when nothing did. */
function judgeStill(step: string, before: Record<StoreName, Grid>, after: Record<StoreName, Grid>,
  moved: ReadonlySet<string>, problems: string[]): void {
  for (const store of ['inventory', 'stash'] as const) {
    const wrong = shifted(before[store], after[store], moved);
    if (wrong.length) {
      const some = wrong.slice(0, 3).join(', ');
      problems.push(`${step}: ${wrong.length} other items of the ${store} moved (${some})`);
    }
  }
}

/** The mouse pressed at `from`, moved in steps to `to` with the frames between, and let go there. */
async function dragTo(lab: Lab, from: PagePoint, to: PagePoint, whileHeld?: () => Promise<void>): Promise<void> {
  await lab.mouseDown(from);
  await lab.step(1);
  for (let step = 1; step <= DRAG_STEPS; step++) {
    const share = step / DRAG_STEPS;
    await lab.mouseTo({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    await lab.step(1);
  }
  await whileHeld?.();
  await lab.mouseUp(to);
  await lab.step(FOLLOW_FRAMES);
}

/** `store`'s `at`th cell, scrolled into sight in its grid. */
async function cellShown(lab: Lab, store: StoreName, at: number): Promise<HTMLElement> {
  const cell = document.querySelectorAll<HTMLElement>(`#${store} .sitem`)[at];
  if (!cell) throw new Error(`storecells: the ${store} has no cell ${at}`);
  if (!seenOf(cell)) {
    cell.scrollIntoView({ block: 'nearest' });
    await lab.step(FOLLOW_FRAMES);
  }
  if (!seenOf(cell)) {
    const grid = document.getElementById(store)!;
    const box = boxOf(cell);
    throw new Error(`storecells: the ${store}'s cell ${at} is out of sight (its grid seen: ${seenOf(grid)}, `
      + `the panels: ${menus.panelsOpen()}, drawn at ${Math.round(box.x)},${Math.round(box.y)} `
      + `${Math.round(box.width)}x${Math.round(box.height)})`);
  }
  return cell;
}

/** The chest's panels shown, the lobby's rail turned to the gear where a short screen shows one panel at a time;
 *  whether it was turned. */
async function openChest(lab: Lab): Promise<boolean> {
  await showPanels(lab, 'chest');
  const inventory = document.getElementById('inventory');
  const turned = !inventory || !seenOf(inventory);
  const gearTab = document.querySelector<HTMLElement>('#lobby-rail [data-lt="gear"]');
  if (turned && gearTab) await lab.clickOn(gearTab);
  await lab.step(FOLLOW_FRAMES);
  return turned;
}

/** The rail turned back to the hero where `openChest` turned it, and the panels as they were. */
function closeChest(turned: boolean): void {
  if (turned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
  panelsBack();
}

/** The first empty cell of a grid (its length: none). */
const firstFree = (grid: Grid): number => (grid.includes(null) ? grid.indexOf(null) : grid.length);

/** An inventory item dragged by the mouse onto an empty cell of the stash: it stands there, the rest where they did. */
async function dragToStash(lab: Lab, problems: string[]): Promise<string> {
  const before = await gridsNow(lab);
  const id = before.inventory[DRAGGED_CELL];
  if (!id) throw new Error('storecells: no item in the dragged cell');
  const from = await cellShown(lab, 'inventory', DRAGGED_CELL);
  const onto = await cellShown(lab, 'stash', DROP_CELL);
  if (onto.dataset.item) throw new Error(`storecells: the stash's cell ${DROP_CELL} isn't empty`);
  await dragTo(lab, middleOf(from), middleOf(onto));
  const after = await gridsNow(lab);
  if (!G.profile.stash.some((it) => it.id === id)) throw new Error('storecells: the drag moved nothing');
  judgeStill('a drag to the stash', before, after, new Set([id]), problems);
  if (after.inventory[DRAGGED_CELL] !== null) problems.push('a drag to the stash: its inventory cell was filled');
  const landed = after.stash.indexOf(id);
  if (landed !== DROP_CELL) problems.push(`a drag to the stash: it stands in cell ${landed}, not ${DROP_CELL}`);
  return `dragged ${rarityOf(id)} from inventory cell ${DRAGGED_CELL} onto stash cell ${DROP_CELL}: `
    + `in cell ${landed}, ${countShifted(before, after, id)} others moved`;
}

/** the panels pictured while a drag is held, the grid it goes to lit (the report's moments) */
const moments: Pictured[] = [];

/** how many times its pixels the panels are pictured, so the lit grids read at a glance */
const PANELS_MAGNIFY = 2;

/** The two grids and the equipment over them, as the kit draws them, pictured close up. */
function panelsClip(): Clip {
  const inventory = boxOf(document.getElementById('inventory')!);
  const stash = boxOf(document.getElementById('stash')!);
  const top = Math.max(0, inventory.y - 220);
  const bottom = Math.max(inventory.bottom, stash.bottom) + 12;
  const left = Math.min(inventory.x, stash.x) - 12;
  const width = Math.max(inventory.right, stash.right) + 12 - left;
  return { x: left, y: top, width, height: bottom - top, magnify: PANELS_MAGNIFY };
}

/** A cell of a store, as a step names it. */
interface CellAt {
  store: StoreName;
  at: number;
}

/** The item in `from` dragged by the mouse onto the cell `to` (an item or empty): it stands in `to`, what stood there
 *  in `from` (the two swapped, or `from` left empty), every other item where it was, and `to`'s grid lit while the
 *  drag was held. */
async function dragCell(lab: Lab, step: string, from: CellAt, to: CellAt, problems: string[],
  picture?: string): Promise<string> {
  const before = await gridsNow(lab);
  const id = before[from.store][from.at];
  const there = before[to.store][to.at] ?? null;
  if (!id) throw new Error(`storecells: ${step}: no item in the ${from.store}'s cell ${from.at}`);
  const fromCell = await cellShown(lab, from.store, from.at);
  const toCell = await cellShown(lab, to.store, to.at);
  let lit = false;
  const heldOver = async () => {
    lit = document.getElementById(to.store)?.classList.contains('droppable') ?? false;
    if (picture) moments.push(await lab.screen(picture, [`${step}, held`], panelsClip()));
  };
  await dragTo(lab, middleOf(fromCell), middleOf(toCell), heldOver);
  const after = await gridsNow(lab);
  judgeStill(step, before, after, new Set([id, ...(there ? [there] : [])]), problems);
  const landed = after[to.store].indexOf(id);
  if (landed !== to.at) problems.push(`${step}: it stands in ${to.store} cell ${landed}, not ${to.at}`);
  if (after[from.store][from.at] !== there) {
    problems.push(`${step}: its own cell holds ${after[from.store][from.at]}, not ${there ?? 'nothing'}`);
  }
  if (!lit) problems.push(`${step}: the ${to.store}'s grid was not lit while the drag was held`);
  const what = there ? `dropped onto ${rarityOf(there)}` : 'dropped onto an empty cell';
  return `${step}: ${rarityOf(id)} from ${from.store} cell ${from.at} to ${to.store} cell ${landed}, ${what}, `
    + `the grid ${lit ? 'lit' : 'dark'}, ${countShifted(before, after, id, there ?? '')} others moved`;
}

/** A drag within the inventory onto an empty cell (the hole the drag to the stash left). */
async function moveWithin(lab: Lab, problems: string[]): Promise<string> {
  const [from, to] = REPLACED_CELLS;
  return dragCell(lab, 'a drag within the inventory onto an empty cell', { store: 'inventory', at: from },
    { store: 'inventory', at: to }, problems);
}

/** Drags onto an item: within the inventory (the two swap), and from the stash while the inventory has room (the
 *  two exchanged). */
async function swapOnto(lab: Lab, problems: string[]): Promise<string[]> {
  const [swapFrom, swapTo] = SWAPPED_CELLS;
  const [stashFrom, inventoryTo] = EXCHANGED_CELLS;
  return [
    await dragCell(lab, 'a drag within the inventory onto an item', { store: 'inventory', at: swapFrom },
      { store: 'inventory', at: swapTo }, problems, 'drag-within'),
    await dragCell(lab, 'a drag from the stash onto an inventory item', { store: 'stash', at: stashFrom },
      { store: 'inventory', at: inventoryTo }, problems),
  ];
}

/** A stash item Shift-right-clicked: it goes to the inventory's first free cell (the hole the drags left). */
async function sendBack(lab: Lab, problems: string[]): Promise<string> {
  const before = await gridsNow(lab);
  const id = before.stash[SENT_BACK_CELL];
  if (!id) throw new Error('storecells: no item in the stash cell sent back');
  const cell = await cellShown(lab, 'stash', SENT_BACK_CELL);
  cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, shiftKey: true }));
  await lab.step(FOLLOW_FRAMES);
  const after = await gridsNow(lab);
  if (!G.profile.inventory.some((it) => it.id === id)) throw new Error('storecells: the Shift-right-click moved nothing');
  judgeStill('a Shift-right-click to the inventory', before, after, new Set([id]), problems);
  const expected = firstFree(before.inventory);
  const landed = after.inventory.indexOf(id);
  if (landed !== expected) {
    problems.push(`a Shift-right-click to the inventory: it stands in cell ${landed}, not the first free, ${expected}`);
  }
  if (after.stash[SENT_BACK_CELL] !== null) problems.push('a Shift-right-click to the inventory: its stash cell was filled');
  return `sent ${rarityOf(id)} from stash cell ${SENT_BACK_CELL} back: in inventory cell ${landed}, `
    + `${countShifted(before, after, id)} others moved`;
}

/** The hero loaded again from his save: every item in its cell. */
async function reload(lab: Lab, problems: string[]): Promise<string> {
  const before = await gridsNow(lab);
  G.profile = loadProfile(G.profile.classId);
  const after = await gridsNow(lab);
  judgeStill('loading the hero again', before, after, new Set(), problems);
  return `loaded again: ${countShifted(before, after, '')} items moved`;
}

/** how many commons of level 1 are rolled for one weaker than every planted item before giving up */
const WEAKEST_TRIES = 50;

/** A common of level 1 that ranks below every one of `others` (its stats roll at random, so rolled till it does). */
function weakerThanAll(others: Item[]): Item {
  for (let attempt = 0; attempt < WEAKEST_TRIES; attempt++) {
    const rolled = makeItem({ slot: 'ring', rarity: 'common', cls: G.player.cls, ilvl: 1 });
    const candidate = { ...rolled, id: 'lab-cells-weakest' };
    if (others.every((it) => byValue(it, candidate) < 0)) return candidate;
  }
  throw new Error(`storecells: no common of level 1 in ${WEAKEST_TRIES} ranked below every planted item`);
}

/** Spoils banked into two full stores: the weakest of everything let go, the newcomer in its cell, the rest still. */
async function bankIntoFull(lab: Lab, problems: string[]): Promise<string> {
  const profile = G.profile;
  profile.inventory = planted(RUN.stores.inventory, 'full-carried');
  profile.stash = planted(RUN.stores.stash, 'full-kept');
  // (planted items of one rarity and level tie in worth, so one is made weaker than all)
  const weakest = weakerThanAll([...profile.inventory, ...profile.stash]);
  profile.inventory[WEAKEST_CELL] = weakest;
  // (the cells as a load lays them out, saved: a save with none from main's side is laid out the same)
  saveProfile(profile);
  G.profile = loadProfile(profile.classId);
  const before = await gridsNow(lab);
  const spoil = { ...makeItem({ slot: 'chest', rarity: 'ultimate', cls: G.player.cls, ilvl: 5 }), id: 'lab-cells-spoil' };
  const stored = [...G.profile.inventory, ...G.profile.stash];
  const weakestStore: StoreName = 'inventory';
  const weakestCell = before[weakestStore].indexOf(weakest.id);
  const placed = bankItems(G.profile, [spoil]);
  const after = await gridsNow(lab);
  const kept = new Set([...G.profile.inventory, ...G.profile.stash].map((it) => it.id));
  if (placed.discarded !== 1 || kept.has(weakest.id) || !kept.has(spoil.id)) {
    problems.push(`a bank into full stores: let go ${placed.discarded}, the weakest ${kept.has(weakest.id) ? 'kept' : 'gone'}, `
      + `the spoil ${kept.has(spoil.id) ? 'kept' : 'gone'}`);
  }
  judgeStill('a bank into full stores', before, after, new Set([weakest.id, spoil.id]), problems);
  const landed = after[weakestStore].indexOf(spoil.id);
  if (landed !== weakestCell) {
    problems.push(`a bank into full stores: the spoil stands in ${weakestStore} cell ${landed}, not the freed ${weakestCell}`);
  }
  return `banked an ultimate into 40/40: the weakest (${weakest.rarity}, ${weakestStore} cell ${weakestCell}) let go, `
    + `the spoil in ${weakestStore} cell ${landed}, ${countShifted(before, after, spoil.id, weakest.id)} others moved`;
}

/** The rarity of a planted item by its id. */
function rarityOf(id: string): string {
  return [...G.profile.inventory, ...G.profile.stash].find((it) => it.id === id)?.rarity ?? 'unknown';
}

/** How many items other than `moved` stand in another cell after than before, both stores. */
function countShifted(before: Record<StoreName, Grid>, after: Record<StoreName, Grid>, ...moved: string[]): number {
  const skip = new Set(moved);
  return shifted(before.inventory, after.inventory, skip).length + shifted(before.stash, after.stash, skip).length;
}

/** The moves each way, a load and a bank, each read off both grids as drawn. */
export async function storeCells(lab: Lab, options: StoreCellsOptions): Promise<Report> {
  await lab.setup(options.fixture);
  moments.length = 0;
  // (the set-up starts a run: the chest is the village's)
  if (G.mode !== 'menu') await toLobby(lab);
  const flag = (menus as Record<string, unknown>).STORE_CELLS as { kept: boolean } | undefined;
  if (options.canary && !flag) throw new Error('storecells: this tree has no STORE_CELLS to plant the canary in');
  const profile = G.profile;
  profile.inventory = planted(CARRIED, 'carried');
  profile.stash = planted(STASHED, 'kept');
  saveProfile(profile);
  G.profile = loadProfile(profile.classId);
  const turned = await openChest(lab);
  if (flag) flag.kept = !options.canary;
  const problems: string[] = [];
  const lines: string[] = [];
  try {
    lines.push(await dragToStash(lab, problems));
    lines.push(await moveWithin(lab, problems));
    lines.push(await sendBack(lab, problems));
    lines.push(...await swapOnto(lab, problems));
    lines.push(await reload(lab, problems));
    lines.push(await bankIntoFull(lab, problems));
  } finally {
    if (flag) flag.kept = true;
    closeChest(turned);
  }
  const text = lines.join('\n');
  if (!options.canary) return { text, problems, moments: moments.splice(0) };
  const caught = problems.some((problem) => problem.startsWith('a drag to the stash'));
  return {
    text: `${text}\ncanary (the grids sorted by rarity): ${problems.length} problems`,
    problems: caught ? [] : ['the canary (the grids sorted by rarity) went unseen'],
  };
}
