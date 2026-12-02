// A guide portrait's matte (`portraitDraw.ts`): the picture drawn against black and against white made one with an
// alpha of its own. Worked out in a worker (`portraitMatte.worker.ts`): read back and matted on the page, each
// picture's two reads and its loop were 8 ms of a frame of the guide's opening, 21 pictures in a row. Pure, so the
// page works it out the same where it has no worker.

/** under this share of the backdrop showing through a pixel is solid; over `1 - SOLID`, the backdrop alone */
const SOLID = 0.03;

/**
 * `dark` (the picture on black, RGBA) matted in place against `light` (on white): where the two differ the backdrop
 * shows through, by as much as they differ against how far apart the backdrops were drawn (read at the first pixel,
 * a corner, as the grade drew them). A pixel's colour is what's left of it on black with the backdrop taken out.
 */
export function matte(dark: Uint8ClampedArray, light: Uint8ClampedArray): void {
  const apart = [0, 1, 2].map((channel) => Math.max(1, light[channel] - dark[channel]));
  const backdrop = [dark[0], dark[1], dark[2]];
  for (let at = 0; at < dark.length; at += 4) {
    let through = 0;
    for (let channel = 0; channel < 3; channel++) through += (light[at + channel] - dark[at + channel]) / apart[channel];
    through = Math.min(1, Math.max(0, through / 3));
    if (through < SOLID) through = 0;
    if (through > 1 - SOLID) through = 1;
    const alpha = 1 - through;
    for (let channel = 0; channel < 3; channel++) {
      const left = dark[at + channel] - through * backdrop[channel];
      dark[at + channel] = alpha > 0 ? Math.min(255, Math.max(0, left / alpha)) : 0;
    }
    dark[at + 3] = Math.round(alpha * 255);
  }
}

/** Offset that centers the visible subject in its square without resizing it. */
export function portraitOffset({ data, width, height }: ImageData): [number, number] {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 128) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return [0, 0];
  return [Math.round((width - 1 - left - right) / 2), Math.round((height - 1 - top - bottom) / 2)];
}

/** What the page sends the worker: the two snapshots and their side (px). */
export interface MatteAsk {
  id: number;
  onBlack: ImageBitmap;
  onWhite: ImageBitmap;
  side: number;
  center: boolean;
}

/** What the worker sends back: the matted picture, or none where it couldn't. */
export interface MatteMade {
  id: number;
  picture: ImageBitmap | null;
}
