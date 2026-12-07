// The minimap's sculpted bezel on the page's side: asked of its worker (`minimapBezel.worker.ts`) at the screen's
// pixels a px of the HUD, kept as a canvas once it comes, the one for the ratio asked last alone (a new ratio, a
// window moved to another screen, asks again). Until it comes the column draws its plain bezel.
import { BEZEL_FORM } from './minimapBezelSculpt';

/** the bezel made, at the ratio it was made for */
let made: { ratio: number; canvas: HTMLCanvasElement } | null = null;
/** the ratio asked for last */
let asked = 0;
let worker: Worker | null = null;

/** Takes the worker's picture into a canvas, if it's for the ratio asked last. */
function received(e: MessageEvent<{ ratio: number; w: number; h: number; pixels: Uint8ClampedArray }>): void {
  const { ratio, w, h, pixels } = e.data;
  if (ratio !== asked) return;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels), w, h), 0, 0);
  made = { ratio, canvas };
}

/** The bezel at `ratio` pixels a px of the HUD, asked for if it isn't made yet: null until it comes. */
export function bezelAt(ratio: number): HTMLCanvasElement | null {
  if (!(ratio > 0)) return null;
  if (made?.ratio === ratio) return made.canvas;
  if (asked !== ratio) {
    asked = ratio;
    worker ??= new Worker(new URL('./minimapBezel.worker.ts', import.meta.url), { type: 'module', name: 'minimap-bezel' });
    worker.onmessage = received;
    worker.postMessage({ ratio });
  }
  return null;
}

/** the piece's box and the disk's (px of the HUD): the piece stands `over` past the disk on every side */
export const BEZEL_BOX = BEZEL_FORM.box;
export const BEZEL_OVER = (BEZEL_FORM.box - BEZEL_FORM.disk) / 2;
export const BEZEL_DISK = BEZEL_FORM.disk;
export const BEZEL_BAND = BEZEL_FORM.band;
