// `lab wearswaps`: gear put on and taken off by drag with no free cell, as the wearing rules allow (src/loot/wear.ts;
// from the owner: "we need swap without free slot, users complained", "it should also be possible to equip two handed
// instead of one handed and shield... as long as there is space to take off 2 items (1 available slot, 1 replacing
// current)", "and vice versa"). At the chest, a warrior with his inventory full (or one cell free) drags as a player
// does: worn gear onto a stored piece (the two change places), a stored piece onto an equipment slot, a worn
// one-hander to the other hand. After each it reads what he wears and the inventory's grid as drawn: each piece where
// the rules put it, every other item in its cell, and what took the drop lit while it was held (a refused drop
// dark). `--canary`: worn gear dragged onto a stored piece never swaps (`WORN_SWAPS`), which the first step catches.
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { makeItem } from '../../../src/loot/items';
import { saveProfile } from '../../../src/loot/profile';
import * as menus from '../../../src/ui/menus';
import { toLobby } from './hallMoves';
import { middleOf, seenOf, type Fixture, type Lab, type Pictured, type Report } from './lab';
import { cellShown, closeChest, dragTo, FOLLOW_FRAMES, gridsNow, openChest, panelsClip, type Grid } from './storeDrag';
import type { Item, Slot } from '../../../src/types';

export interface WearSwapsOptions {
  fixture: Fixture;
  /** Worn gear dragged onto a stored piece never swaps, which the first step must catch. */
  canary: boolean;
}

/** the inventory's cell the piece a step drags onto or from stands in */
const TARGET_CELL = 1;
/** the inventory's cell left empty where a step has one free */
const FREE_CELL = 6;

/** The pieces the steps wear and drag, by name, each a warrior's of its base. */
const PIECES = {
  sword: ['weapon', 'Sword'],
  axe: ['weapon', 'Axe'],
  greatsword: ['weapon', 'Greatsword'],
  shield: ['offhand', 'Shield'],
  helm: ['head', 'Helm'],
  otherHelm: ['head', 'Greathelm'],
} as const satisfies Record<string, readonly [Slot, string]>;
type Piece = keyof typeof PIECES;

/** A drag's end: an equipment slot, or the inventory's target cell. */
type End = { slot: Slot } | 'cell';

/** One drag, the gear before and what the rules make of it. */
interface Step {
  name: string;
  /** what he wears before, by slot */
  worn: Partial<Record<Slot, Piece>>;
  /** the stored piece in the target cell */
  stored: Piece;
  /** whether the inventory has a free cell (FREE_CELL) or is full */
  oneFree: boolean;
  from: End;
  to: End;
  /** what he wears after, by slot (none: as before, the drop refused) */
  wears?: Partial<Record<Slot, Piece>>;
  /** where pieces taken off stand after, by cell */
  cells?: Record<number, Piece>;
  /** pictured while held */
  picture?: string;
}

const STEPS: Step[] = [
  {
    name: 'a worn helm dragged onto a stored helm, the inventory full: the two change places',
    worn: { weapon: 'sword', offhand: 'shield', head: 'helm' }, stored: 'otherHelm', oneFree: false,
    from: { slot: 'head' }, to: 'cell',
    wears: { weapon: 'sword', offhand: 'shield', head: 'otherHelm' }, cells: { [TARGET_CELL]: 'helm' },
    picture: 'worn-onto-stored',
  },
  {
    name: 'a two-hander onto the weapon slot over a one-hander and a shield, the inventory full: refused',
    worn: { weapon: 'sword', offhand: 'shield' }, stored: 'greatsword', oneFree: false,
    from: 'cell', to: { slot: 'weapon' },
  },
  {
    name: 'a two-hander onto the weapon slot over a one-hander and a shield, one cell free: both come off',
    worn: { weapon: 'sword', offhand: 'shield' }, stored: 'greatsword', oneFree: true,
    from: 'cell', to: { slot: 'weapon' },
    wears: { weapon: 'greatsword' }, cells: { [TARGET_CELL]: 'sword', [FREE_CELL]: 'shield' },
  },
  {
    name: 'a shield onto the off-hand beside a worn two-hander, the inventory full: the two-hander in its cell',
    worn: { weapon: 'greatsword' }, stored: 'shield', oneFree: false,
    from: 'cell', to: { slot: 'offhand' },
    wears: { offhand: 'shield' }, cells: { [TARGET_CELL]: 'greatsword' },
  },
  {
    name: 'a one-hander onto the weapon slot over a worn two-hander, the inventory full: the two change places',
    worn: { weapon: 'greatsword' }, stored: 'sword', oneFree: false,
    from: 'cell', to: { slot: 'weapon' },
    wears: { weapon: 'sword' }, cells: { [TARGET_CELL]: 'greatsword' },
  },
  {
    name: 'a worn shield dragged onto a stored two-hander, one cell free: it goes on, both hands come off',
    worn: { weapon: 'sword', offhand: 'shield' }, stored: 'greatsword', oneFree: true,
    from: { slot: 'offhand' }, to: 'cell',
    wears: { weapon: 'greatsword' }, cells: { [TARGET_CELL]: 'shield', [FREE_CELL]: 'sword' },
  },
  {
    name: 'a worn two-hander dragged onto a stored shield, the inventory full: the shield goes on',
    worn: { weapon: 'greatsword' }, stored: 'shield', oneFree: false,
    from: { slot: 'weapon' }, to: 'cell',
    wears: { offhand: 'shield' }, cells: { [TARGET_CELL]: 'greatsword' },
  },
  {
    name: 'a worn main-hand sword dragged onto the off-hand\'s axe: the hands change',
    worn: { weapon: 'sword', offhand: 'axe' }, stored: 'helm', oneFree: false,
    from: { slot: 'weapon' }, to: { slot: 'offhand' },
    wears: { weapon: 'axe', offhand: 'sword' },
  },
];

/** The piece `name` of this step, made afresh (its id names it). */
function pieceOf(name: Piece): Item {
  const [slot, base] = PIECES[name];
  return { ...makeItem({ slot, base, rarity: 'rare', cls: G.player.cls, ilvl: 5 }), id: `lab-wear-${name}` };
}

/** The inventory's filler: rings, which no step's drag fits. */
function filler(index: number): Item {
  return { ...makeItem({ slot: 'ring', rarity: 'common', cls: G.player.cls, ilvl: 5 }), id: `lab-wear-ring-${index}` };
}

/** The hero dressed and his inventory laid out for `step`: its stored piece in the target cell, rings in the rest,
 *  one cell left empty where it asks, the stash empty. */
function setUp(step: Step): void {
  const size = RUN.stores.inventory;
  const cells: Grid = Array.from({ length: size }, (_, at) => `lab-wear-ring-${at}`);
  cells[TARGET_CELL] = `lab-wear-${step.stored}`;
  if (step.oneFree) cells[FREE_CELL] = null;
  const profile = G.profile;
  profile.equipped = {};
  for (const [slot, piece] of Object.entries(step.worn)) profile.equipped[slot as Slot] = pieceOf(piece);
  profile.inventory = cells.flatMap((id, at) => {
    if (id === null) return [];
    return [at === TARGET_CELL ? pieceOf(step.stored) : filler(at)];
  });
  profile.stash = [];
  profile.cells = { inventory: cells, stash: [] };
  saveProfile(profile);
}

/** The page element a drag's end names. */
async function endOf(lab: Lab, end: End): Promise<HTMLElement> {
  if (end === 'cell') return cellShown(lab, 'inventory', TARGET_CELL);
  const slot = document.querySelector<HTMLElement>(`.eslot[data-slot="${end.slot}"]`);
  if (!slot) throw new Error(`wearswaps: no equipment slot ${end.slot}`);
  if (!seenOf(slot)) {
    slot.scrollIntoView({ block: 'nearest' });
    await lab.step(FOLLOW_FRAMES);
  }
  return slot;
}

/** Whether a drop on `end` is lit while held: the slot itself, or the cell or its whole grid. */
function litAt(end: End, element: HTMLElement): boolean {
  if (element.classList.contains('droppable')) return true;
  return end === 'cell' && (document.getElementById('inventory')?.classList.contains('droppable') ?? false);
}

/** What he wears, by slot, as the steps name the pieces (an unknown piece by its id). */
function wornNow(): Partial<Record<Slot, string>> {
  const worn: Partial<Record<Slot, string>> = {};
  for (const [slot, it] of Object.entries(G.profile.equipped)) worn[slot as Slot] = it.id.replace('lab-wear-', '');
  return worn;
}

const asText = (worn: Partial<Record<Slot, string>>): string => JSON.stringify(worn);

/** One step dragged and judged; its line. */
async function run(lab: Lab, step: Step, problems: string[], moments: Pictured[]): Promise<string> {
  setUp(step);
  const before = (await gridsNow(lab)).inventory;
  const from = await endOf(lab, step.from);
  const to = await endOf(lab, step.to);
  let lit = false;
  const held = async () => {
    lit = litAt(step.to, to);
    if (step.picture) moments.push(await lab.screen(step.picture, [`${step.name}, held`], panelsClip()));
  };
  await dragTo(lab, middleOf(from), middleOf(to), held);
  const after = (await gridsNow(lab)).inventory;
  const wears = asText(wornNow());
  const expected = asText(step.wears ?? step.worn);
  const fail = (what: string) => problems.push(`${step.name}: ${what}`);
  if (wears !== expected) fail(`he wears ${wears}, not ${expected}`);
  if (lit !== Boolean(step.wears)) fail(step.wears ? 'the drop was dark while held' : 'a refused drop was lit');
  const placed = new Map(Object.entries(step.cells ?? {}).map(([at, piece]) => [Number(at), `lab-wear-${piece}`]));
  for (const [at, id] of placed) if (after[at] !== id) fail(`cell ${at} holds ${after[at]}, not ${id}`);
  const moved = before.filter((id, at) => !placed.has(at) && id !== null && after[at] !== id
    && id !== `lab-wear-${step.stored}`);
  if (moved.length) fail(`${moved.length} other items moved (${moved.slice(0, 3).join(', ')})`);
  const count = after.filter((id) => id !== null).length;
  return `${step.name}: wears ${wears}, the drop ${lit ? 'lit' : 'dark'}, ${count}/${after.length} held, `
    + `${moved.length} others moved`;
}

export async function wearSwaps(lab: Lab, options: WearSwapsOptions): Promise<Report> {
  await lab.setup(options.fixture);
  if (G.player.cls.id !== 'warrior') throw new Error('wearswaps needs --class warrior (its two-handers and shields)');
  // (the set-up starts a run: the chest is the village's)
  if (G.mode !== 'menu') await toLobby(lab);
  const flag = (menus as Record<string, unknown>).WORN_SWAPS as { on: boolean } | undefined;
  if (options.canary && !flag) throw new Error('wearswaps: this tree has no WORN_SWAPS to plant the canary in');
  const turned = await openChest(lab);
  if (flag) flag.on = !options.canary;
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  try {
    for (const step of STEPS) lines.push(await run(lab, step, problems, moments));
  } finally {
    if (flag) flag.on = true;
    closeChest(turned);
  }
  const text = lines.join('\n');
  if (!options.canary) return { text, problems, moments };
  const caught = problems.some((problem) => problem.startsWith(STEPS[0].name));
  return {
    text: `${text}\ncanary (worn gear never swaps): ${problems.length} problems`,
    problems: caught ? [] : ['the canary (worn gear never swaps) went unseen'],
  };
}
