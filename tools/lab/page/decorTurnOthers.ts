// `lab decor --turn`'s read of the curios beside the card's spot (from Victor's review of #1321: "Cannot rotate
// curios anymore. Think you broke something. No hover hint either"). E opens the nearest spot, often an empty one
// beside the piece the player meant, and only the shown spot's piece took the pointer: the one he pointed at showed
// no prompt and turned nothing. So the card is opened on an empty spot with a curio standing on a spot beside it in
// sight: the mouse over that piece shows the prompt, a drag across it turns it and keeps the turn on its own spot,
// the card staying where it was, and a press on it let go without a drag shows its spot's card. `--canary` takes the
// shown spot's piece alone (`SPOT_TURN.shownOnly`), as before the fix: the prompt and the turn must go unseen.
import type { Lab, PagePoint } from './lab';
import { boxOf } from './lab';
import { G } from '../../../src/state';
import type { DecorId, SpotId } from '../../../src/data/decor';
import * as decor from '../../../src/loot/decor';
import * as home from '../../../src/world/homeDecor';
import { goUse, villageObject } from '../../../src/game/village';
import { SPOT_TURN } from '../../../src/ui/screens/curioSpot/spotTurn';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { SETTLE, standAt, type Findings } from './decorStand';
import { pieceMiddle, prompt, storedTurn } from './decorTurnDrag';

/** the empty spot the card opens on, and the spots beside it a curio may stand on in its shot, nearest first */
const EMPTY: SpotId = 'mantel-3';
const BESIDE: readonly SpotId[] = ['mantel-2', 'mantel-4', 'mantel-1'];
/** frames for the walk to the spot, and frames after the mouse moves */
const WALK_MOST = 900;
const LAID_OUT = 3;
/** how far the drag goes (css px) and the turn it keeps (degrees: the drag's 0.75 a px) */
const DRAG_PX = 120;
const DRAG_TURN = 90;

const panel = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;

/** Whether `at` is inside the window and off the card. */
function inSight(at: PagePoint): boolean {
  const card = boxOf(panel());
  const onCard = at.x >= card.left && at.x <= card.right && at.y >= card.top && at.y <= card.bottom;
  return at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight && !onCard;
}

/** The slot with `id` on `spot` alone, its own way, saved and shown in the room. */
function standAlone(id: DecorId, spot: SpotId): void {
  decor.keepArrangement(G.profile, new Map([[spot, id]]), new Map());
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
}

/** The card opened on `EMPTY`, walked to from the room's middle as a use walks him. */
async function openedOnEmpty(lab: Lab): Promise<boolean> {
  await standAt(lab, 0, 1.2, Math.PI, 'top');
  goUse(villageObject(`curioSpot-${EMPTY}`)!);
  return lab.until(() => curioSpotShown() === EMPTY, WALK_MOST, '').then(() => true, () => false);
}

/** The first spot beside `EMPTY` whose piece of `id` stands in sight with the card open there, or none: the card is
 *  opened again on each, as its shot frames the room from the spot it shows. */
async function besideInSight(lab: Lab, id: DecorId): Promise<SpotId | null> {
  for (const spot of BESIDE) {
    standAlone(id, spot);
    if (!await openedOnEmpty(lab)) return null;
    await lab.step(SETTLE * 4);
    if (inSight(pieceMiddle(id, spot))) return spot;
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
  }
  return null;
}

/** The mouse over the piece beside: the prompt shown. */
async function hovered(lab: Lab, id: DecorId, spot: SpotId): Promise<boolean> {
  await lab.mouseTo({ x: 12, y: Math.round(innerHeight * 0.3) });
  await lab.step(LAID_OUT);
  await lab.mouseTo(pieceMiddle(id, spot));
  await lab.step(LAID_OUT);
  return prompt().shown;
}

/** The left button dragged `DRAG_PX` across the piece beside, a move a frame: the turn it kept on its spot. */
async function dragged(lab: Lab, id: DecorId, spot: SpotId): Promise<number | undefined> {
  const start = pieceMiddle(id, spot);
  await lab.mouseDown(start);
  await lab.step(1);
  for (let k = 1; k <= 6; k++) {
    await lab.mouseTo({ x: start.x + Math.round((DRAG_PX * k) / 6), y: start.y });
    await lab.step(1);
  }
  await lab.mouseUp({ x: start.x + DRAG_PX, y: start.y });
  await lab.step(SETTLE);
  return storedTurn(spot);
}

/** A press on the piece beside let go where it went down: the spot the card shows after. */
async function clicked(lab: Lab, id: DecorId, spot: SpotId): Promise<SpotId | null> {
  const at = pieceMiddle(id, spot);
  await lab.mouseDown(at);
  await lab.step(1);
  await lab.mouseUp(at);
  await lab.step(SETTLE);
  return curioSpotShown();
}

/** One round of the reads from the card on `EMPTY`: the prompt, the drag, the click; each its problem where it
 *  fails. Returns whether every read held. */
async function round(lab: Lab, f: Findings, id: DecorId, spot: SpotId, label: string): Promise<boolean> {
  const problems: string[] = [];
  const shown = await hovered(lab, id, spot);
  if (!shown) problems.push(`the mouse over the ${id} on ${spot} showed no prompt`);
  const kept = await dragged(lab, id, spot);
  if (kept !== DRAG_TURN) problems.push(`a drag across the ${id} on ${spot} kept ${kept ?? 'no turn'}`);
  if (curioSpotShown() !== EMPTY) problems.push(`a drag on the ${id} beside took the card off ${EMPTY}`);
  const after = await clicked(lab, id, spot);
  if (after !== spot) problems.push(`a click on the ${id} on ${spot} left the card on ${after ?? 'nothing'}`);
  f.lines.push(`${label}: the ${id} on ${spot}, the card on ${EMPTY}: prompt ${shown ? 'shown' : 'hidden'}, `
    + `dragged ${DRAG_PX} px kept ${kept ?? 'no turn'}, clicked: the card on ${after ?? 'nothing'}`);
  if (label === 'beside') f.problems.push(...problems);
  return problems.length === 0;
}

/** The reads beside, then (with `canary`) again with the shown spot's piece alone taken, which must fail. Leaves the
 *  card closed. Returns whether the canary was caught (true without one). */
export async function othersRead(lab: Lab, f: Findings, id: DecorId, canary: boolean): Promise<boolean> {
  const spot = await besideInSight(lab, id);
  if (!spot) {
    f.problems.push(`no spot beside ${EMPTY} showed the ${id} in sight of its card`);
    return !canary;
  }
  await round(lab, f, id, spot, 'beside');
  let caught = true;
  if (canary) {
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
    standAlone(id, spot);
    if (await openedOnEmpty(lab)) {
      await lab.step(SETTLE * 4);
      SPOT_TURN.shownOnly = true;
      caught = !await round(lab, f, id, spot, 'canary, the shown spot alone');
      SPOT_TURN.shownOnly = false;
    } else {
      caught = false;
    }
  }
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  return caught;
}
