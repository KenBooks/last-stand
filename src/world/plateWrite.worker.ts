// The library's bestiary plate written off the page (#1506, `plateShown.ts`): its parchment, frame and words, and its
// figure engraved from the foe's picture, drawn on a canvas of the worker's own and handed back as one picture. On the
// page, the plate written as the library's door was held was a task of 87 to 94 ms, nearly all of it the words'
// `measureText` (`lab ui --states roomsHeld --cold --profile=drawFoePlate`), whose own time measured apart was 5.
import { loadFonts } from './roomPack/fonts';
import { engravingSource } from './foeEngraving';
import { drawFoePlate } from './foePlate';
import { parchment } from './rooms';
import type { PlateAsk, PlateMade } from './plateAsk';

/** `picture` on a canvas of the worker's own, for its engraving to read (`engravingSource` reads a canvas). */
function canvasOf(picture: ImageBitmap): HTMLCanvasElement {
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  canvas.getContext('2d', { willReadFrequently: true })!.drawImage(picture, 0, 0);
  picture.close();
  return canvas as unknown as HTMLCanvasElement;
}

/** The plate `ask` asks for, written: its picture and whether its figure is on it. */
async function written(ask: PlateAsk): Promise<{ plate: ImageBitmap; figure: boolean }> {
  await loadFonts(ask.fonts);
  const source = ask.picture ? engravingSource(canvasOf(ask.picture)) : null;
  const canvas = new OffscreenCanvas(ask.w, ask.h);
  const cx = canvas.getContext('2d')! as unknown as CanvasRenderingContext2D;
  parchment(cx, ask.w, ask.h, ask.seed);
  drawFoePlate(cx, ask.w, ask.h, ask.foe, source);
  return { plate: canvas.transferToImageBitmap(), figure: !!source };
}

self.onmessage = async (event: MessageEvent<PlateAsk>) => {
  const ask = event.data;
  let made: PlateMade = { id: ask.id, plate: null, figure: false };
  try {
    made = { id: ask.id, ...await written(ask) };
  } catch {
    ask.picture?.close();
  }
  (self as unknown as Worker).postMessage(made, made.plate ? [made.plate] : []);
};
