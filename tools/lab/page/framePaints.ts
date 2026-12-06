// What a frame paints, counted (`lab barshow`): the pictures painted into the overlay's atlas (a text, an icon, a
// sculpted piece: `Label.paint`), their pixels, and the copies read back off a 2D canvas (`getImageData`). A
// frame's time isn't the same twice on a shared PC (one frame of the bar's first show read 45 and 81 ms a minute
// apart), and its counts are. A read back is the one to hold at none: a canvas the browser keeps on the GPU is
// copied back through the GPU's process, which waits behind whatever that process is doing, and the lobby's first
// seconds are spent compiling there (from the owner's own report, trace SJ7N-P529: 132 ms painting the panels in
// the frame of a visit's first key, where the bar's runs each read a column of their piece back, twenty reads).
import { Label } from '../../../src/ui/overlay/layer';

/** What was painted: how many pictures, their pixels in the atlas, how many copies were read back off a canvas, and
 *  how long the paints and the painted rows' sends to the GPU took by the browser's clock (ms). */
export interface FramePaints { pictures: number; pixels: number; readBacks: number; paintMs: number; sendMs: number }

/** No paints. */
export const noPaints = (): FramePaints => ({ pictures: 0, pixels: 0, readBacks: 0, paintMs: 0, sendMs: 0 });

const realNow = (): number => window.__labClock.realNow();

/** `more` added to `sum`. */
export function addPaints(sum: FramePaints, more: FramePaints): void {
  sum.pictures += more.pictures;
  sum.pixels += more.pixels;
  sum.readBacks += more.readBacks;
  sum.paintMs += more.paintMs;
  sum.sendMs += more.sendMs;
}

/** What `run` painted: `Label.paint`, the 2D canvas's `getImageData` and the GPU queue's copies of a canvas are
 *  counted and timed while it runs, and put back. */
export async function paintsIn(run: () => Promise<void>): Promise<FramePaints> {
  const counted = noPaints();
  const paint = Label.prototype.paint;
  const read = CanvasRenderingContext2D.prototype.getImageData;
  const send = GPUQueue.prototype.copyExternalImageToTexture;
  Label.prototype.paint = function countedPaint(this: Label, ratio: number): void {
    const { w, h } = this.size;
    if (w > 0 && h > 0) {
      counted.pictures++;
      counted.pixels += Math.ceil(w * ratio) * Math.ceil(h * ratio);
    }
    const began = realNow();
    paint.call(this, ratio);
    counted.paintMs += realNow() - began;
  };
  const timedSend = function timedSend(this: GPUQueue, ...asked: Parameters<typeof send>): undefined {
    const began = realNow();
    send.apply(this, asked);
    counted.sendMs += realNow() - began;
  };
  GPUQueue.prototype.copyExternalImageToTexture = timedSend as typeof send;
  CanvasRenderingContext2D.prototype.getImageData = function countedRead(
    this: CanvasRenderingContext2D,
    ...asked: Parameters<typeof read>
  ): ImageData {
    counted.readBacks++;
    return read.apply(this, asked);
  };
  try {
    await run();
  } finally {
    Label.prototype.paint = paint;
    CanvasRenderingContext2D.prototype.getImageData = read;
    GPUQueue.prototype.copyExternalImageToTexture = send;
  }
  return counted;
}

/** How long `paints` took, in words: "painting 6.1, sending 2.3". */
export function paintTimesSaid(paints: FramePaints): string {
  return `painting ${paints.paintMs.toFixed(1)}, sending ${paints.sendMs.toFixed(1)}`;
}

/** `paints` in words: "143 pictures (812 thousand pixels), 0 read back". */
export function paintsSaid(paints: FramePaints): string {
  const pixels = Math.round(paints.pixels / 1000);
  return `${paints.pictures} pictures (${pixels} thousand pixels), ${paints.readBacks} read back`;
}

/** The canary's plant: a canvas read back in each frame's ticks until the call returned is made. */
export function plantReadBack(onFrame: (tick: () => void) => () => void): () => void {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d');
  return onFrame(() => {
    context?.getImageData(0, 0, 1, 1);
  });
}
