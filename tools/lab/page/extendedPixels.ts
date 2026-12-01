// The engine's canvas read back as floats, past 1 where it's brighter than white: a canvas made in extended range
// (HDR, src/core/hdr.ts) holds extended sRGB, encoded, and a read through an 8-bit 2D canvas (`webGpuPixels`) clips
// it at 1. It's drawn onto a 2D canvas of half floats and read as such, in the task that drew it.
import { drawnCanvas } from './pixels';

/** A 2D context's settings that Chrome takes and TypeScript's DOM types don't have yet. */
interface FloatSettings extends CanvasRenderingContext2DSettings {
  colorType: 'float16';
}

/** `getImageData`'s settings for half floats, and what it gives then. */
interface FloatRead extends ImageDataSettings {
  pixelFormat: 'rgba-float16';
}
type FloatImage = { data: ArrayLike<number>; width: number; height: number };

/** The engine's canvas as last drawn, every channel as encoded (past 1 in HDR), rows from the bottom up as the lab's
 *  canvases read; null where this browser has no 2D canvas of half floats. */
export function extendedPixels(): { pixels: Float32Array; width: number; height: number } | null {
  const shown = drawnCanvas();
  const { width, height } = shown;
  const copy = document.createElement('canvas');
  copy.width = width;
  copy.height = height;
  const settings: FloatSettings = { colorType: 'float16', willReadFrequently: true };
  const context = copy.getContext('2d', settings);
  if (!context) return null;
  context.drawImage(shown, 0, 0);
  const read: FloatRead = { pixelFormat: 'rgba-float16' };
  let image: FloatImage;
  try {
    image = context.getImageData(0, 0, width, height, read) as unknown as FloatImage;
  } catch {
    return null;
  }
  return { pixels: fromTheBottom(image.data, width, height), width, height };
}

/** `data`'s rows, read from the top, laid from the bottom up. */
function fromTheBottom(data: ArrayLike<number>, width: number, height: number): Float32Array {
  const pixels = new Float32Array(width * height * 4);
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    const from = y * row;
    const to = (height - 1 - y) * row;
    for (let index = 0; index < row; index++) pixels[to + index] = data[from + index];
  }
  return pixels;
}
