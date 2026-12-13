// A curio turned on its display spot by hand, to any angle, while the spot's card shows (curioSpot.ts; from Victor's
// review of #1321, of the quarter turns' Turn button: "Awkward controls. Can we make it a smooth turn using a mouse
// hold and drag? ... you hover over the curio, it shows LMB to rotate. You press and hold and rotate to any angle").
// The pointer over a piece on any spot in sight shows the village's own prompt over it, "LMB Rotate" (`promptArt`,
// drawn by the engine over the world); on touch, with nothing to hover, "Drag Rotate" stands over the shown spot's.
// Every curio standing in the room is turned so, not the shown spot's alone (from Victor's review of #1321: "Cannot
// rotate curios anymore... No hover hint either": E opens the nearest spot, often an empty one beside the piece he
// meant, and the piece he pointed at took nothing); a press on another spot's piece let go without a drag picks that
// spot, as a click on the room does.
// The left button held on the piece (a finger on touch) and dragged sideways turns it live in the room, a drag to the
// right swinging its front to the right as seen (`DEGREES_PER_PX`), and it stays where it's let go, kept with the
// arrangement then and not before. It turns only as far as it fits its spot's share (world/homeDecor.ts
// `turnToward`): dragged on past that it stands at the edge, and comes back at once as the drag does. Let go within
// `SNAP` of a right angle it rests on it, so a piece is squared on its spot without hunting for it. Held, R turns it
// the same way (Shift and R the other), for a keyboard alone. The card frees the mouse in every view (main.ts lets
// mouse look go while a dialog is up), and the camera stands on its staged shot, so the drag is the same through
// the eyes, over the shoulder and from above; its press is taken before the game's own listeners hear it, so neither
// the room's spot pick nor a finger's look round turns anything else meanwhile.
import { Box3, Vec3, boundsOf } from '../../../engine/api/index.ts';
import type { DecorId, SpotId } from '../../../data/decor';
import { angleApart, angleOf } from '../../../loot/decor';
import { homeDecor, turnFits, turnShown, turnToward } from '../../../world/homeDecor';
import { input, isDown, overPanels } from '../../../core/input';
import { G } from '../../../state';
import { anchorLabel, promptArt } from '../../floaters';
import { ORDER, type Label } from '../../overlay/layer';

/** how far a drag turns the piece (degrees a css px: a full turn in 480 px, a quarter in a finger's short swipe) */
const DEGREES_PER_PX = 0.75;
/** how near a right angle a turn let go rests on it (degrees) */
const SNAP = 5;
/** how fast R held turns it (degrees a second) */
const KEY_SPEED = 90;
/** how far round the piece's box on the screen the pointer still takes it (css px) */
const REACH = 14;
/** how far a press moves before it turns the piece (css px): less, let go, it was a click */
const STILL = 3;
/** how far over the piece's top its prompt stands (m) */
const OVER = 0.06;
/** the room the prompt takes over its point on the screen (css px, its height and a margin at the largest HUD) */
const PROMPT_ROOM = 64;
/** the prompt's look: the village's objects' (`sitHint.ts`) */
const LOOK = { face: 'display', size: 14, weight: 700, spacing: 0.5, color: '#ffe7b0' } as const;

/** The drag as `lab decor --turn` may hold it: `dead`, its canary's, a drag that turns nothing; `shownOnly`, the
 *  shown spot's piece alone taken, as before the owner's review ("Cannot rotate curios anymore"). */
export const SPOT_TURN = { dead: false, shownOnly: false };

/** A curio that may be turned: its spot, the curio standing there as kept and its turn (degrees). */
export interface Turnable { spot: SpotId; id: DecorId; angle: number }

/** What the card hands the turning: the curios that may be turned and how they stand, the spot it shows, and how a
 *  turn is kept and a spot picked. */
export interface TurnHost {
  /** every curio standing in the room that may be turned: none while the card is put away or a curio chosen is shown
   *  in a spot's place */
  turnables(): Turnable[];
  /** the spot the card shows, or null */
  shown(): SpotId | null;
  /** the turn kept, said on the card (`stopped`: it was dragged on past what fits) */
  keep(spot: SpotId, id: DecorId, angle: number, stopped: boolean): void;
  /** the card shown for `spot` (a press on its piece let go without a drag) */
  pick(spot: SpotId): void;
}

/** A turn under way: by a press (its pointer, where it went down, the turn it started from) or by R. */
interface Turning {
  spot: SpotId;
  id: DecorId;
  /** the pointer turning it, or null for the keys */
  pointer: number | null;
  /** the pointer's x where the turn now would be the start's, as a drag stopped at an edge takes up its slack */
  x0: number;
  /** where the press went down (css px), and whether it has moved past `STILL` from there */
  down: { x: number; y: number };
  moved: boolean;
  from: number;
  now: number;
  /** whether it was dragged on past what fits */
  stopped: boolean;
}

let host: TurnHost | null = null;
let turning: Turning | null = null;
/** where the mouse is over the room (css px), or null off it */
let mouse: { x: number; y: number } | null = null;
let label: Label | null = null;
/** the prompt's art as shown (mouse or touch), so it's painted again only as that changes */
let shownArt: 'mouse' | 'touch' | null = null;

/** The piece shown on `spot`, its box in the world. */
function pieceBox(spot: SpotId): Box3 | null {
  const p = homeDecor().find((piece) => piece.spot === spot && piece.shown);
  if (!p) return null;
  p.piece.updateMatrixWorld(true);
  const box = boundsOf(p.piece, new Box3(), true);
  return box.isEmpty() ? null : box;
}

/** How far the piece on `spot` stands from the camera (m) where (x, y) on the screen (css px) is over it, within
 *  `REACH` of its box as seen; null where it isn't (or the piece is behind the camera). */
function overPiece(spot: SpotId, x: number, y: number): number | null {
  const box = pieceBox(spot);
  if (!box) return null;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const cx of [box.min.x, box.max.x]) {
    for (const cy of [box.min.y, box.max.y]) {
      for (const cz of [box.min.z, box.max.z]) {
        const p = new Vec3(cx, cy, cz).project(G.camera);
        if (p.z > 1) return null;
        const sx = ((p.x + 1) / 2) * innerWidth, sy = ((1 - p.y) / 2) * innerHeight;
        [left, right, top, bottom] = [Math.min(left, sx), Math.max(right, sx), Math.min(top, sy), Math.max(bottom, sy)];
      }
    }
  }
  const over = x >= left - REACH && x <= right + REACH && y >= top - REACH && y <= bottom + REACH;
  return over ? box.getCenter(new Vec3()).distanceTo(G.camera.position) : null;
}

/** The curio that may be turned under (x, y) on the screen (css px), the nearest the camera where boxes overlap;
 *  null for none, or over a panel the kit draws. */
function pointedAt(x: number, y: number): Turnable | null {
  if (!host || overPanels.at(x, y)) return null;
  let best: Turnable | null = null;
  let nearest = Infinity;
  for (const can of host.turnables()) {
    if (SPOT_TURN.shownOnly && can.spot !== host.shown()) continue;
    const far = overPiece(can.spot, x, y);
    if (far === null || far >= nearest) continue;
    nearest = far;
    best = can;
  }
  return best;
}

/** The shown spot's curio where it may be turned (R's, and the prompt's on touch), or null. */
function shownTurnable(): Turnable | null {
  const shown = host?.shown();
  return host?.turnables().find((can) => can.spot === shown) ?? null;
}

/** The turn `wanted` comes to from `turn.now`, as far as it fits; the drag's slack taken up where it stops. */
function turnTo(turn: Turning, wanted: number): void {
  const now = turnToward(turn.id, turn.spot, turn.now, wanted);
  if (Math.abs(now - wanted) > 1e-6) turn.stopped = true;
  turn.now = now;
  turnShown(turn.spot, now);
}

/** The right angle `angle` rests on when let go within `SNAP` of it where it fits there, else `angle` itself. */
export function restingAngle(id: DecorId, spot: SpotId, angle: number): number {
  const square = Math.round(angle / 90) * 90;
  if (Math.abs(angle - square) > SNAP || !turnFits(id, spot, square)) return angle;
  return square;
}

/** The turn under way let go: rested on a right angle near it, kept and said. */
function letGo(): void {
  const turn = turning;
  turning = null;
  if (!turn || !host) return;
  const rest = restingAngle(turn.id, turn.spot, turn.now);
  turnShown(turn.spot, rest);
  if (Math.abs(angleApart(rest, turn.from)) < 0.05 && !turn.stopped) return;
  host.keep(turn.spot, turn.id, angleOf(rest), turn.stopped);
}

/** The curio a press at `e` starts turning: on the room (not a panel the kit draws), over a piece that may be turned,
 *  the left button or a finger; null otherwise. */
function startsTurn(e: PointerEvent): Turnable | null {
  if (!host || turning || !(e.target instanceof HTMLCanvasElement)) return null;
  if (e.pointerType === 'mouse' && e.button !== 0) return null;
  return pointedAt(e.clientX, e.clientY);
}

/** The press that starts a turn, taken before any other listener hears it (the spot pick, a finger's look round). */
function press(e: PointerEvent): void {
  const can = startsTurn(e);
  if (!can) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  (e.target as HTMLCanvasElement).setPointerCapture?.(e.pointerId);
  turning = { spot: can.spot, id: can.id, pointer: e.pointerId, x0: e.clientX, down: { x: e.clientX, y: e.clientY },
    moved: false, from: can.angle, now: can.angle, stopped: false };
}

/** The drag turning the piece: its turn from where it started, by how far the pointer moved once it has moved past
 *  `STILL` (a click picks the spot, and turns nothing). */
function drag(e: PointerEvent): void {
  if (e.pointerType === 'mouse') mouse = e.target instanceof HTMLCanvasElement ? { x: e.clientX, y: e.clientY } : null;
  const turn = turning;
  if (!turn || turn.pointer !== e.pointerId) return;
  // (the mouse let go where no release reached the page, outside the window: its buttons say so)
  if (e.pointerType === 'mouse' && !(e.buttons & 1)) {
    letGo();
    return;
  }
  e.stopImmediatePropagation();
  if (!turn.moved && Math.hypot(e.clientX - turn.down.x, e.clientY - turn.down.y) <= STILL) return;
  turn.moved = true;
  const wanted = SPOT_TURN.dead ? turn.from : turn.from + (e.clientX - turn.x0) * DEGREES_PER_PX;
  turnTo(turn, wanted);
  // (stopped at an edge: the pointer's start moved along, so turning back turns at once)
  if (Math.abs(turn.now - wanted) > 1e-6) turn.x0 = e.clientX - (turn.now - turn.from) / DEGREES_PER_PX;
}

/** The pointer let go (or lost): the turn under way kept. The mouse's capture is lost at once in some browsers (the
 *  lab's: its turn ended as it began), so only its release ends its turn. */
function lift(e: PointerEvent): void {
  if (turning?.pointer !== e.pointerId) return;
  if (e.type === 'lostpointercapture' && e.pointerType === 'mouse') return;
  e.stopImmediatePropagation();
  const clicked = turning.moved ? null : turning.spot;
  letGo();
  if (clicked && e.type === 'pointerup' && clicked !== host?.shown()) host?.pick(clicked);
}

/** The mouse's own press and release on a turn under way kept from the game (its attack, its walk from above). */
function mouseButton(e: MouseEvent): void {
  if (turning && turning.pointer !== null) e.stopImmediatePropagation();
}

/** The spot whose piece the prompt stands over: the one turning, the one the mouse points at, or with touch in hand
 *  the shown spot's; null for none. */
function promptSpot(): SpotId | null {
  if (turning) return turning.spot;
  if (input.touchMode) return shownTurnable()?.spot ?? null;
  return mouse ? pointedAt(mouse.x, mouse.y)?.spot ?? null : null;
}

/** Where the prompt stands this frame: over the piece `promptSpot` names; null otherwise. */
function promptAt(): { x: number; y: number; z: number } | null {
  const spot = promptSpot();
  if (!spot) return null;
  const box = pieceBox(spot);
  if (!box) return null;
  const [x, z] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
  // (over the piece, unless that leaves the window's top: an upright screen's shot stands the piece high, its card a
  // sheet at the foot, and the clamp holds the prompt's foot alone, its words 2 px past the top: hung under it there)
  const over = new Vec3(x, box.max.y + OVER, z).project(G.camera);
  const under = ((1 - over.y) / 2) * innerHeight < PROMPT_ROOM;
  if (label) label.ay = under ? 0 : 1;
  return { x, y: under ? box.min.y : box.max.y + OVER, z };
}

/** The prompt's art as the input in hand says it. */
function showPrompt(): void {
  const kind = input.touchMode ? 'touch' : 'mouse';
  if (!label || kind === shownArt) return;
  shownArt = kind;
  label.show(promptArt(kind === 'touch' ? 'Drag' : 'LMB', 'Rotate', LOOK));
}

/** The turning wired to the card's `h` (once, as the card's screen starts: before the room's spot pick, so a press on
 *  the piece is the turn's alone). */
export function turnSpots(h: TurnHost): void {
  host = h;
  addEventListener('pointerdown', press, true);
  addEventListener('pointermove', drag, true);
  addEventListener('pointerup', lift, true);
  addEventListener('pointercancel', lift, true);
  addEventListener('lostpointercapture', lift, true);
  addEventListener('mousedown', mouseButton, true);
  addEventListener('mouseup', mouseButton, true);
  label = anchorLabel(ORDER.tag, promptAt, true);
}

/** Each frame while the card shows (its keys): R held turns the piece, a turn whose spot or curio went is let go,
 *  and the prompt's art follows the input in hand. */
export function updateSpotTurn(): void {
  showPrompt();
  const turn = turning;
  const still = turn && host?.turnables().some((other) => other.spot === turn.spot && other.id === turn.id);
  if (turn && !still) {
    turning = null;
    return;
  }
  // (R turns the shown spot's piece)
  const can = shownTurnable();
  const r = isDown('r');
  if (turning?.pointer === null && !r) {
    letGo();
    return;
  }
  if (!r || !can || (turning && turning.pointer !== null)) return;
  turning ??= { spot: can.spot, id: can.id, pointer: null, x0: 0, down: { x: 0, y: 0 }, moved: true, from: can.angle,
    now: can.angle, stopped: false };
  const way = isDown('shiftleft') || isDown('shiftright') ? -1 : 1;
  turnTo(turning, turning.now + way * KEY_SPEED * G.dt);
}

/** Whether a turn is under way (the lab reads it). */
export const spotTurning = (): boolean => !!turning;

/** The prompt over the piece and the art it shows ('mouse': LMB, 'touch': Drag), once set going (the lab reads it). */
export const spotTurnPrompt = (): { label: Label | null; art: 'mouse' | 'touch' | null } => ({ label, art: shownArt });
