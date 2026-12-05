// What a frame paints, counted (`lab barshow`): the pictures painted into the overlay's atlas (a text, an icon, a
// sculpted piece: `Label.paint`), their pixels, and the copies read back off a 2D canvas (`getImageData`). A
// frame's time isn't the same twice on a shared PC (one frame of the bar's first show read 45 and 81 ms a minute
// apart), and its counts are. A read back is the one to hold at none: a canvas the browser keeps on the GPU is
// copied back through the GPU's process, which waits behind whatever that process is doing, and the lobby's first
// seconds are spent compiling there (from the owner's own report, trace SJ7N-P529: 132 ms painting the panels in
// the frame of a visit's first key, where the bar's runs each read a column of their piece back, twenty reads).
import { Label } from '../../../src/ui/overlay/layer';

/** What was painted: how many pictures, their pixels in the atlas, and how many copies were read back off a canvas. */
export interface FramePaints { pictures: number; pixels: number; readBacks: number }

/** No paints. */
export const noPaints = (): FramePaints => ({ pictures: 0, pixels: 0, readBacks: 0 });

/** `more` added to `sum`. */
export function addPaints(sum: FramePaints, more: FramePaints): void {
  sum.pictures += more.pictures;
  sum.pixels += more.pixels;
  sum.readBacks += more.readBacks;
}

/** What `run` painted: `Label.paint` and the 2D canvas's `getImageData` are counted while it runs, and put back. */
export async function paintsIn(run: () => Promise<void>): Promise<FramePaints> {
  const counted = noPaints();
  const paint = Label.prototype.paint;
  const read = CanvasRenderingContext2D.prototype.getImageData;
  Label.prototype.paint = function countedPaint(this: Label, ratio: number): void {
    const { w, h } = this.size;
    if (w > 0 && h > 0) {
      counted.pictures++;
      counted.pixels += Math.ceil(w * ratio) * Math.ceil(h * ratio);
    }
    paint.call(this, ratio);
  };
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
  }
  return counted;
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
