// `lab ui`'s `floorCrowd` state (#997: a crowded lobby floor), held to the reviews on #1022: 25 items thrown on the
// floor, pictured as the player sees them. Past five drops one plate (`N items`, its rarities, its best power) and no
// tag, hovering an item showing its card and never its tag ("Should expand on click, not on hover"); a click on a
// rarity's count opens its tags with the plate kept, two at once, none of them on the plate or on each other ("If it
// was expanded for a rarity, then it stays, but no overlap. And possible to open two rarities at the same time",
// "Should not overlap"); a click on the plate's title shows every tag and hides it ("When expanded, should hide the
// button"); walked 6 m off, the pile folds back up. With five or fewer drops every tag shows and no plate. Its canary
// turns the tags off: no tag drawn.
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import { clearGround, floorPlate, groundDrops, setFloorTags, throwItem } from '../../../../src/game/groundItems';
import { drawnLabels, ORDER, type Label } from '../../../../src/ui/overlay/layer';
import { project } from '../../../../src/ui/floaters';
import { groundHeight } from '../../../../src/world/ground';
import { asked, plantsCaught, type Found, type Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { RarityId, Slot } from '../../../../src/types';

/** drops thrown for the crowd, and for a pile small enough to show whole */
const THROWN = 25;
const FEW = 3;
/** the canary's plant, named in the problem it must cause */
const PLANT = 'tags off';
/** frames run after each click or move, for the labels to be laid out and drawn */
const SETTLE = 3;
/** how far he walks off the pile for it to fold back up (m: it folds past 5) */
const WALK_OFF = 6;

const SLOTS: Slot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'];
const RARITIES: RarityId[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

/** a box on the page (css px) */
interface Box { x: number; y: number; w: number; h: number }

/** a click at (x, y, css px): through the press the game takes, as the player's own */
async function clickAt(lab: Lab, x: number, y: number): Promise<void> {
  const el = G.renderer.domElement;
  const init = { bubbles: true, button: 0, clientX: x, clientY: y, pointerType: 'mouse' };
  el.dispatchEvent(new PointerEvent('pointerdown', init));
  el.dispatchEvent(new PointerEvent('pointerup', init));
  await lab.step(SETTLE);
}

/** the mouse moved to (x, y, css px) over the game field */
async function hoverAt(lab: Lab, x: number, y: number): Promise<void> {
  const init = { bubbles: true, clientX: x, clientY: y };
  G.renderer.domElement.dispatchEvent(new MouseEvent('mousemove', init));
  await lab.step(SETTLE);
}

/** The floor's labels drawn now (the plate among them). */
const floorLabels = (): Label[] => drawnLabels().filter((l) => l.order === ORDER.floor);

/** Whether two boxes share any of the page. */
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** How many pairs of the floor's labels drawn lie on each other. */
function overlaps(): number {
  const boxes = floorLabels().map((l) => ({ ...l.box }));
  let pairs = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) if (overlap(boxes[i], boxes[j])) pairs++;
  }
  return pairs;
}

/** Whether the item card is up (the tooltip a hovered item shows). */
function cardShown(): boolean {
  const card = document.getElementById('tooltip');
  return !!card && card.style.display !== 'none' && card.getBoundingClientRect().width > 0;
}

/** `count` items thrown on the floor round him, of every rarity in turn, settled: within `SPREAD` m (all thrown one
 *  way they lay under the plate, and none was clear of it to hover) */
async function throwPile(lab: Lab, count: number): Promise<void> {
  clearGround();
  const p = G.player.pos;
  for (let i = 0; i < count; i++) {
    const rarity = RARITIES[i % RARITIES.length];
    const way = (i / count) * Math.PI * 2;
    const at = { x: p.x + Math.sin(way) * SPREAD, z: p.z + Math.cos(way) * SPREAD };
    throwItem(makeItem({ slot: SLOTS[i % SLOTS.length], rarity, ilvl: 12, cls: G.player.cls }), at);
  }
  await lab.step(40);
}

/** how far round him the pile is thrown (m: within the 5 m it folds back up past) */
const SPREAD = 2.5;

/** Where a drop lies on the page (css px), the one furthest from the plate (so the plate isn't what's hovered). */
function dropOffPlate(plate: Box): { x: number; y: number } | null {
  let far: { x: number; y: number } | null = null;
  let most = -1;
  for (const d of groundDrops()) {
    const s = project(d.x, groundHeight(d.x, d.z) + 0.5, d.z);
    if (s.behind) continue;
    const away = Math.hypot(s.x - (plate.x + plate.w / 2), s.y - (plate.y + plate.h / 2));
    if (away > most && !overlap({ x: s.x - 2, y: s.y - 2, w: 4, h: 4 }, plate)) { far = s; most = away; }
  }
  return far;
}

/** A tally of what the checks found: its lines and its problems. */
class Tally {
  readonly lines: string[] = [];
  readonly problems: string[] = [];
  /** `ok` said under `what`, or its problem */
  expect(ok: boolean, what: string, problem: string): void {
    this.lines.push(`  floor: ${what}: ${ok ? 'yes' : 'NO'}`);
    if (!ok) this.problems.push(`floorCrowd: ${problem}`);
  }
}

/** Collapsed: the plate alone; an item hovered shows its card and no tag. */
async function checkCollapsed(lab: Lab, tally: Tally, drops: number): Promise<Box | null> {
  const plate = floorPlate();
  tally.expect(floorLabels().length === 1 && !!plate, `${drops} drops collapsed to the plate alone`,
    `${floorLabels().length} labels drawn for ${drops} drops, expected the plate alone`);
  if (!plate) return null;
  const at = dropOffPlate(plate);
  if (!at) {
    tally.problems.push('floorCrowd: no drop on screen clear of the plate to hover');
    return plate;
  }
  await hoverAt(lab, at.x, at.y);
  tally.expect(cardShown(), 'an item hovered shows its card', 'an item hovered showed no card');
  tally.expect(floorLabels().length === 1, 'an item hovered shows no tag (expands on click alone)',
    `an item hovered drew ${floorLabels().length - 1} tags over the pile`);
  await hoverAt(lab, 2, 2);
  return plate;
}

/** Two rarities opened from the plate: their tags and the plate, none on another, the plate where it stood. */
async function checkRarities(lab: Lab, tally: Tally, plate: Box): Promise<void> {
  const spans = floorPlate()?.spans ?? [];
  if (spans.length < 2) {
    tally.problems.push(`floorCrowd: ${spans.length} rarity counts on the plate, two wanted to open`);
    return;
  }
  const line = floorPlate()!;
  const want = spans.slice(0, 2).map((s) => s.rarity);
  for (const span of spans.slice(0, 2)) await clickAt(lab, span.x + span.w / 2, line.lineY + line.lineH / 2);
  const tags = groundDrops().filter((d) => want.includes(d.item.rarity)).length;
  const after = floorPlate();
  const both = want.join(' and ');
  tally.expect(floorLabels().length === tags + 1 && !!after, `${both} opened: their ${tags} tags and the plate`,
    `${both} opened drew ${floorLabels().length} labels, expected ${tags} tags and the plate`);
  tally.expect(!!after && after.x === plate.x && after.y === plate.y, 'the plate stays where it stood',
    'the plate moved as a rarity was opened');
  tally.expect(overlaps() === 0, 'no tag on the plate or on another', `${overlaps()} pairs of labels overlap`);
}

/** The plate's title clicked: every tag, the plate gone, none overlapping; walked off, folded back up. */
async function checkExpanded(lab: Lab, tally: Tally, drops: number): Promise<void> {
  const plate = floorPlate();
  if (!plate) {
    tally.problems.push('floorCrowd: no plate to expand');
    return;
  }
  await clickAt(lab, plate.x + 10, plate.y + 6);
  tally.expect(floorLabels().length === drops && !floorPlate(), `expanded whole: ${drops} tags, the plate hidden`,
    `expanded whole drew ${floorLabels().length} labels (the plate ${floorPlate() ? 'still shown' : 'hidden'})`);
  tally.expect(overlaps() === 0, 'expanded, no tag on another', `expanded, ${overlaps()} pairs of tags overlap`);
  const p = G.player.pos;
  const home = { x: p.x, z: p.z };
  G.player.place(p.clone().setX(p.x + WALK_OFF).setZ(p.z + WALK_OFF), G.player.facing);
  await lab.step(SETTLE);
  G.player.place(p.clone().setX(home.x).setZ(home.z), G.player.facing);
  await lab.step(SETTLE);
  tally.expect(floorLabels().length === 1 && !!floorPlate(), `walked ${WALK_OFF} m off, folded back to the plate`,
    `walked off and back, ${floorLabels().length} labels drawn, expected the plate alone`);
}

/** Five or fewer: every tag, no plate. */
async function checkFew(lab: Lab, tally: Tally): Promise<void> {
  await throwPile(lab, FEW);
  tally.expect(floorLabels().length === FEW && !floorPlate(), `${FEW} drops: ${FEW} tags, no plate`,
    `${FEW} drops drew ${floorLabels().length} labels (the plate ${floorPlate() ? 'shown' : 'hidden'})`);
  tally.expect(overlaps() === 0, `${FEW} drops, no tag on another`, `${FEW} drops, ${overlaps()} pairs overlap`);
}

const STATE: Steps = {
  order: 118,
  async open(lab) {
    setFloorTags(!asked.canary, false);
    await throwPile(lab, THROWN);
  },
  close() {
    setFloorTags(true, false);
    clearGround();
  },
  async check(canary, lab): Promise<Found> {
    const drops = groundDrops().length;
    if (canary) {
      const tags = floorLabels().length;
      const lines = [`  floor: ${drops} drops`];
      if (tags !== 0) return { lines, problems: [`floorCrowd: with ${PLANT}, ${tags} tags drawn`] };
      return { lines, problems: [`floorCrowd: with ${PLANT}, every tag hidden`] };
    }
    const tally = new Tally();
    tally.lines.push(`  floor: ${drops} drops`);
    const plate = await checkCollapsed(lab, tally, drops);
    if (plate) await checkRarities(lab, tally, plate);
    await checkExpanded(lab, tally, drops);
    await checkFew(lab, tally);
    await throwPile(lab, THROWN);
    return { lines: tally.lines, problems: tally.problems };
  },
  canary: (found, state) => plantsCaught(found, state, [{ name: PLANT, what: PLANT }]),
  /** the pile collapsed with an item hovered, two rarities opened, and expanded whole */
  async pictures(lab: Lab) {
    if (asked.canary) return [];
    const out: Pictured[] = [];
    const plate = floorPlate();
    if (!plate) return out;
    const at = dropOffPlate(plate);
    if (at) {
      await hoverAt(lab, at.x, at.y);
      out.push(await lab.screen('floorCrowd hovered'));
      await hoverAt(lab, 2, 2);
    }
    const line = floorPlate()!;
    for (const span of line.spans.slice(0, 2)) await clickAt(lab, span.x + span.w / 2, line.lineY + line.lineH / 2);
    out.push(await lab.screen('floorCrowd rarities'));
    const now = floorPlate();
    if (now) await clickAt(lab, now.x + 10, now.y + 6);
    out.push(await lab.screen('floorCrowd expanded'));
    return out;
  },
};
export default STATE;
