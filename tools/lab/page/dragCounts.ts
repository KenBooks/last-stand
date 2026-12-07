// What `lab resize --drag` reads of the game round a drag: the bottom bar's pieces sculpted and the page's scales
// written while the window's size moves, how long a size is stepped to have stood, and the engine's canvas fitted to
// the window once it has (#1236). Each reads the game's own count where the tree has it (an A/B's other commit may
// not: 0 there), or what the page shows (the canvas's size).
import * as heldScene from '../../../src/engine/heldScene';
import * as pieceStore from '../../../src/ui/barPieceStore';
import * as scale from '../../../src/ui/scale';
import { drawnCanvas } from './pixels';

/** a lab frame's length on the game's clock (ms): a hair over a 60th of a second (`node/browser.mjs`) */
const LAB_FRAME_MS = 1000 / 60;
/** the frames stepped past the size's stand, for the frame that fits the scene to it to be drawn */
const PAST_STAND = 4;

/** The frames a size is stepped at for it to have stood (`HELD_SCENE.standsMs` in src/engine/heldScene.ts, after
 *  which the scene's targets are fitted to it; none on a commit without it): stepped 8 frames, 133 ms of the game's
 *  clock, a size "stood" while the scene was still held, and the flicker watch held a held frame to a held frame. */
export function framesToStand(): number {
  const held = (heldScene as { HELD_SCENE?: { standsMs: number } }).HELD_SCENE;
  const standsMs = held?.standsMs ?? 0;
  return Math.ceil(standsMs / LAB_FRAME_MS) + PAST_STAND;
}

/** How many of the bar's pieces have been handed to their maker while the window's size moved (`SCULPTED_MOVING`
 *  in src/ui/barPieceStore.ts; 0 on a commit without it). */
export function sculptedMoving(): number {
  const counted = (pieceStore as { SCULPTED_MOVING?: { count: number } }).SCULPTED_MOVING;
  return counted?.count ?? 0;
}

/** How many of the scales have been told the page's stylesheet while the window's size moved (`STYLED_MOVING` in
 *  src/ui/scale.ts; 0 on a commit without it). */
export function styledMoving(): number {
  const counted = (scale as { STYLED_MOVING?: { count: number } }).STYLED_MOVING;
  return counted?.count ?? 0;
}

/** A canvas's size in words. */
const sizeOf = (canvas: HTMLCanvasElement): string => `${canvas.width}x${canvas.height}`;

/** Whether the engine's canvas is the window's own pixels once the size has stood, in words if not. */
export function canvasUnfitted(): string | null {
  const canvas = drawnCanvas();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.floor(innerWidth * ratio);
  const height = Math.floor(innerHeight * ratio);
  if (canvas.width === width && canvas.height === height) return null;
  return `the canvas ${sizeOf(canvas)} on a window of ${width}x${height} pixels`;
}
