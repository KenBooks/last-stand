// `lab village`'s items dragged with a real mouse (from play, on main: "when dragging weapon into off hand it
// freezes", "dragging weapon from main hand to inventory freezes too", "these drag rectangles stayed after closing
// inventory"): at the chest, what the hero wears in a slot is dragged to the stash and comes off, a stash item is
// dragged onto its slot and goes on, and no drag's picture is left on the screen after either. The kit plays HTML's
// drag and drop from the pointer's own events (`src/ui/kit/forward.ts`), and it told a drop with the data of a drag
// it had already let go: the drop threw, nothing landed and the picture stayed. `canary` lets the worn item go on
// its own slot, which must be read as still worn.
import { middleOf } from './lab';
import type { Lab, PagePoint } from './lab';
import { G } from '../../../src/state';
import { input, overPanels } from '../../../src/core/input';
import { makeItem } from '../../../src/loot/items';
import { equipFromStash } from '../../../src/loot/profile';
import { CLASSES } from '../../../src/data/classes';
import { openPanels, renderMenu } from '../../../src/ui/menus';
import { LAYERS, layer } from '../../../src/ui/kit/panelLayers';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { perfClock } from '../../../src/ui/perfHud';
import { kitSent, panelsRemoved } from '../../../src/ui/kit/kitCounts';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import type { Slot } from '../../../src/types';

/** the frames the panels are given to show the filled stash before a drag */
const SETTLE = 12;
/** how far the mouse moves off its press before the drag's way to its target (css px): past the kit's threshold */
const PULL = 14;

/** how many items the stash holds while it's dragged in: a player's late in a save (54 of 60 in the report) */
const STASH_HELD = 54;

/** The stash filled to `STASH_HELD` with items of the hero's class; the items added, to take out after. */
function fillStash(): Set<string> {
  const added = new Set<string>();
  const cls = CLASSES[G.profile.classId];
  while (G.profile.stash.length < STASH_HELD) {
    const item = makeItem({ rarity: 'magic', ilvl: 5, cls });
    G.profile.stash.push(item);
    added.add(item.id);
  }
  return added;
}

/** the frames timed after a drop, and the most the slowest of them may take (ms): a hitch a player sees. With 54
 *  items held it was 24 to 28 on this PC, 13 to 17 of it the kit making every cell's panel again as the stash's list
 *  of cells changed; with the cells' panels kept (`followKeyed` in ui/kit/sheet.ts) it's 17 to 19 */
const FRAMES_AFTER = 8;
const FRAME_MOST_MS = 30;
/** the most panels a drop may take away and make again: the slots, the attributes and the cells that came or went
 *  (44 to 59 as it stands; with every cell of the stash made again, 378) */
const PANELS_MOST = 120;
/** the least a part of a frame takes to be named (ms) */
const PART_NAMED_MS = 1;

const realNow = (): number => window.__labClock.realNow();

/** A drop as it was timed: the drop's own work (the page's handlers, in the mouse's release), the slowest of the
 *  frames after it and that frame's parts. */
interface DropTimed {
  drop: number;
  slowest: number;
  parts: string;
  /** the panels the kit took away for it, and how many times it sent the engine anything (a panel made, a style, a
   *  look, a picture, a move) */
  removed: number;
  sent: number;
  /** the stash's cells read as drawn, and how many stand before the cell before them */
  cells: number;
  outOfOrder: number;
}

/** The stash's cells as drawn against their order on the page: how many were read, and how many stand before the
 *  one before them (row by row, left to right). The kit keeps a cell's panel as the list changes and moves it to
 *  its new place: one left where it was shows an item in another's cell. */
function cellsInOrder(): { cells: number; outOfOrder: number } {
  const cells = [...document.querySelectorAll('#stash > .sitem')];
  let outOfOrder = 0;
  let last = { x: -Infinity, y: -Infinity };
  for (const cell of cells) {
    const at = middleOf(cell);
    const below = at.y > last.y + 1;
    const beside = Math.abs(at.y - last.y) <= 1 && at.x > last.x;
    if (!below && !beside) outOfOrder++;
    last = at;
  }
  return { cells: cells.length, outOfOrder };
}

/** What a drop took, said in a few words. */
function timedSaid(timed: DropTimed): string {
  return `its drop ${timed.drop.toFixed(1)} ms, the slowest frame after ${timed.slowest.toFixed(1)} ms (${timed.parts}); `
    + `${timed.removed} panels taken away, ${timed.sent} sent to the engine; ${timed.outOfOrder} of the stash's `
    + `${timed.cells} cells out of their order`;
}

/** The first slot the hero wears something in. */
function wornSlot(): Slot {
  const worn = Object.entries(G.profile.equipped).find(([, item]) => item);
  if (!worn) throw new Error('lab: village: the hero wears nothing to drag');
  return worn[0] as Slot;
}

/** The page's element at `selector`, which must be there. */
function part(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: village: no ${selector} on the page`);
  return found;
}

/** The pictures of drags on the screen now: none once a drag is over. */
function dragPictures(): number {
  return layer(LAYERS.drag).inside.length;
}

/** The mouse pressed on `from`, pulled off its press and moved to `to`, and let go there, as a player drags; the
 *  drop and the frames after it timed by the browser's clock. */
async function dragged(lab: Lab, from: PagePoint, to: PagePoint): Promise<DropTimed> {
  await lab.mouseDown(from);
  await lab.mouseTo({ x: from.x + PULL, y: from.y });
  await lab.mouseTo({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  await lab.mouseTo(to);
  const removedBefore = panelsRemoved();
  const sentBefore = kitSent();
  const released = realNow();
  await lab.mouseUp(to);
  const timed: DropTimed = { drop: realNow() - released, slowest: 0, parts: '', removed: 0, sent: 0, cells: 0,
    outOfOrder: 0 };
  for (let frame = 0; frame < FRAMES_AFTER; frame++) {
    const began = realNow();
    await lab.step(1);
    const took = realNow() - began;
    if (took > timed.slowest) {
      const named = lastFrameParts().filter((part) => part.ms >= PART_NAMED_MS);
      timed.slowest = took;
      timed.parts = `frame ${frame + 1}: ${named.map((part) => `${part.name} ${part.ms.toFixed(1)}`).join(', ')}`;
    }
    // (the browser let go between frames, as a player's game lets it)
    await window.__labClock.realFrame();
  }
  timed.removed = panelsRemoved() - removedBefore;
  timed.sent = kitSent() - sentBefore;
  Object.assign(timed, cellsInOrder());
  return timed;
}

/** A real right press at `at`, held and let go: whether the game took it as a press on the world (the button down
 *  for it, as a skill's key is read). */
async function rightPressTaken(lab: Lab, at: PagePoint): Promise<boolean> {
  await lab.mouseDown(at, 'right');
  const taken = input.mouse.right;
  await lab.mouseUp(at, 'right');
  await lab.step(2);
  return taken;
}

/** A place on the screen with none of the UI's panels under it (css px). */
function worldPoint(): PagePoint {
  const tried: [number, number][] = [[0.2, 0.5], [0.1, 0.35], [0.3, 0.7], [0.15, 0.8]];
  const spot = tried.find(([across, down]) => !overPanels.at(innerWidth * across, innerHeight * down));
  if (!spot) throw new Error('lab: village: no place on the screen clear of the panels to press');
  return { x: innerWidth * spot[0], y: innerHeight * spot[1] };
}

/**
 * A right click on what the hero wears and on a stash item, at the chest (from play: "when using right click to
 * remove/add, it says can only cast skills in training yard, we need to suppress that here"): each is the panels',
 * taking the item off and putting one on, and the game takes neither as a press on the world, which casts or says
 * where skills are cast. `canary` presses on the world, which must be read as taken.
 */
export async function rightClickIsPanels(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const slot = wornSlot();
  const item = G.profile.equipped[slot]!;
  const slotAt = `.eslot[data-slot="${slot}"]`;
  openPanels('chest');
  await lab.step(SETTLE);
  try {
    if (canary) {
      const taken = await rightPressTaken(lab, worldPoint());
      const line = `a right press on the world: ${taken ? 'taken by the game' : 'not taken'}`;
      return { lines: [line], problems: [], caught: taken, moments: [] };
    }
    const offTaken = await rightPressTaken(lab, middleOf(part(slotAt)));
    const cameOff = !G.profile.equipped[slot];
    const back = document.querySelector<HTMLElement>(`#stash .sitem[data-slot="${slot}"][draggable="true"]`);
    const onTaken = back ? await rightPressTaken(lab, middleOf(back)) : false;
    const wentOn = Boolean(G.profile.equipped[slot]);
    const said = (taken: boolean): string => (taken ? 'taken by the game as a press on the world' : 'the panels\' alone');
    const line = `a right click on the worn ${slot}: ${cameOff ? 'came off' : 'still worn'}, ${said(offTaken)}; `
      + `on a stash ${slot}: ${wentOn ? 'went on' : 'stayed in the stash'}, ${said(onTaken)}`;
    const fine = cameOff && wentOn && !offTaken && !onTaken;
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [] };
  } finally {
    if (G.profile.equipped[slot]?.id !== item.id && G.profile.stash.some((one) => one.id === item.id)) {
      equipFromStash(G.profile, item.id, slot);
    }
    openPanels(null);
  }
}

/** What the hero wears dragged to the stash and a stash item dragged onto its slot, each landing, no picture left. */
export async function itemsDragged(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const slot = wornSlot();
  const item = G.profile.equipped[slot]!;
  const slotAt = `.eslot[data-slot="${slot}"]`;
  const filled = fillStash();
  openPanels('chest');
  renderMenu();
  await lab.step(SETTLE);
  // (the frames' parts timed by the browser's clock: the lab's stands still within a frame)
  const clock = perfClock.now;
  perfClock.now = realNow;
  try {
    const worn = middleOf(part(slotAt));
    const off = await dragged(lab, worn, canary ? { x: worn.x + PULL, y: worn.y } : middleOf(part('#stash')));
    const cameOff = !G.profile.equipped[slot];
    const leftAfterOff = dragPictures();
    if (canary) {
      const line = `the worn ${slot} let go on its own slot: ${cameOff ? 'came off' : 'still worn'}`;
      return { lines: [line], problems: [], caught: !cameOff, moments: [] };
    }
    const held = G.profile.stash.length;
    const back = document.querySelector<HTMLElement>(`#stash .sitem[data-slot="${slot}"][draggable="true"]`);
    let wentOn = false;
    let on: DropTimed | null = null;
    if (back) {
      on = await dragged(lab, middleOf(back), middleOf(part(slotAt)));
      wentOn = Boolean(G.profile.equipped[slot]) && G.profile.stash.length === held - 1;
    }
    const leftAfterOn = dragPictures();
    const line = `the worn ${slot} dragged to the stash: ${cameOff ? 'came off' : 'still worn'}, `
      + `${leftAfterOff} of the drag's pictures left; a stash ${slot} dragged onto its slot: `
      + `${wentOn ? 'went on' : back ? 'stayed in the stash' : 'none in the stash to drag'}, ${leftAfterOn} left`;
    const fine = cameOff && wentOn && leftAfterOff === 0 && leftAfterOn === 0;
    const lines = [line, `the stash holding ${held} items`, `taken off: ${timedSaid(off)}`, ...(on ? [`put on: ${timedSaid(on)}`] : [])];
    const problems = fine ? [] : [line];
    for (const [what, timed] of [['taken off', off], ['put on', on]] as const) {
      if (!timed) continue;
      if (timed.slowest > FRAME_MOST_MS) {
        problems.push(`an item ${what} by a drag held a frame ${timed.slowest.toFixed(1)} ms (${timed.parts}), `
          + `${FRAME_MOST_MS} at most`);
      }
      if (timed.removed > PANELS_MOST) {
        problems.push(`an item ${what} by a drag had ${timed.removed} panels taken away and made again, `
          + `${PANELS_MOST} at most (the stash's cells kept: \`followKeyed\` in ui/kit/sheet.ts)`);
      }
      if (timed.cells < STASH_HELD || timed.outOfOrder > 0) {
        problems.push(`an item ${what} by a drag left ${timed.outOfOrder} of the stash's ${timed.cells} cells drawn `
          + 'out of their order');
      }
    }
    // (pictured after both drops: a cell made while the sheet held what was shown must show once it lets go)
    const after = await lab.screen('the stash after an item taken off and put on', []);
    return { lines, problems, caught: null, moments: [after] };
  } finally {
    perfClock.now = clock;
    G.profile.stash = G.profile.stash.filter((one) => !filled.has(one.id));
    // (the hero as he was: the item he wore back on him, whatever a drag put there)
    if (G.profile.equipped[slot]?.id !== item.id && G.profile.stash.some((one) => one.id === item.id)) {
      equipFromStash(G.profile, item.id, slot);
    }
    openPanels(null);
  }
}
