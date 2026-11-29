// The loading screen's exit's canvas as `lab wind` reads it: its pixels round the lobby logo as the exit last drew
// them, and how many of the logo's pictures it has been handed. Drawn by the engine (Bulwark's wind.rs, a WebGPU
// canvas), it's read in the task that drew it (`WIND_WATCH.drawn` in src/ui/logoWind.ts), as the browser takes the
// frame after it; a tree from before that (main's, for `--ab`) drew it on a WebGL2 context of its own, read back
// with `readPixels` whenever asked.
import * as logoWind from '../../../src/ui/logoWind';

/** An area of the screen, device px from its top left. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The exit's canvas, read. */
export interface FieldReader {
  /** Its pixels in `area` as last drawn, rows from the top, premultiplied as the canvas holds them; none where it
   *  wasn't read there. */
  pixels(area: Area): Uint8Array | null;
  /** How many of the lobby logo's pictures it has been handed since the reader was made. */
  uploads(): number;
  /** The reader let go. */
  stop(): void;
}

/** The watch the engine's field reports to, in a tree that has one. */
type Watch = { homes: number; drawn: ((canvas: HTMLCanvasElement) => void) | null };
const watchOf = (): Watch | undefined => (logoWind as { WIND_WATCH?: Watch }).WIND_WATCH;

/** The reader for the exit the tree draws, made before it starts: `areaOf` says where the logo's patch is now. */
export function fieldReader(areaOf: () => Area): FieldReader {
  const watch = watchOf();
  return watch ? new EngineField(watch, areaOf) : new GlField();
}

/** The engine's field: its canvas copied as each frame is drawn, the logo's patch alone. */
class EngineField implements FieldReader {
  private area: Area | null = null;
  private latest: Uint8Array | null = null;
  private readonly first: number;
  private readonly copy = document.createElement('canvas');

  constructor(private readonly watch: Watch, private readonly areaOf: () => Area) {
    this.first = watch.homes;
    watch.drawn = (canvas) => this.take(canvas);
  }

  pixels(area: Area): Uint8Array | null {
    return this.area && sameArea(this.area, area) ? this.latest : null;
  }

  uploads(): number {
    return this.watch.homes - this.first;
  }

  stop(): void {
    this.watch.drawn = null;
  }

  private take(canvas: HTMLCanvasElement): void {
    const area = this.areaOf();
    this.copy.width = area.width;
    this.copy.height = area.height;
    const context = this.copy.getContext('2d', { willReadFrequently: true })!;
    context.clearRect(0, 0, area.width, area.height);
    context.drawImage(canvas, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
    this.latest = premultiplied(context.getImageData(0, 0, area.width, area.height).data);
    this.area = area;
  }
}

/** A 2D canvas's pixels (their colours divided by their alpha) premultiplied again, as the field's canvas held them. */
function premultiplied(data: Uint8ClampedArray): Uint8Array {
  const pixels = new Uint8Array(data.length);
  for (let at = 0; at < data.length; at += 4) {
    const alpha = data[at + 3];
    pixels[at] = Math.round(data[at] * alpha / 255);
    pixels[at + 1] = Math.round(data[at + 1] * alpha / 255);
    pixels[at + 2] = Math.round(data[at + 2] * alpha / 255);
    pixels[at + 3] = alpha;
  }
  return pixels;
}

/** A WebGL2 field's (a tree from before the engine drew it): its canvas found on the page, read whenever asked. */
class GlField implements FieldReader {
  private readonly gl: WebGL2RenderingContext;
  private count = 0;

  constructor() {
    const canvases = [...document.querySelectorAll<HTMLCanvasElement>('body > canvas')];
    const field = canvases.filter((canvas) => canvas.style.zIndex === '101').at(-1);
    const gl = field?.getContext('webgl2');
    if (!gl) throw new Error('lab: wind: the exit\'s canvas wasn\'t found');
    this.gl = gl;
    const upload = gl.texImage2D as (...values: unknown[]) => void;
    const counted = { reader: this };
    gl.texImage2D = function (this: WebGL2RenderingContext, ...values: unknown[]) {
      counted.reader.count++;
      return upload.apply(this, values);
    } as typeof gl.texImage2D;
  }

  pixels(area: Area): Uint8Array {
    const gl = this.gl;
    const rows = new Uint8Array(area.width * area.height * 4);
    gl.readPixels(area.x, gl.drawingBufferHeight - area.y - area.height, area.width, area.height, gl.RGBA,
      gl.UNSIGNED_BYTE, rows);
    // (its drawing buffer's rows run from its bottom)
    const pixels = new Uint8Array(rows.length);
    const row = area.width * 4;
    for (let r = 0; r < area.height; r++) {
      pixels.set(rows.subarray((area.height - 1 - r) * row, (area.height - r) * row), r * row);
    }
    return pixels;
  }

  uploads(): number {
    return this.count;
  }

  stop(): void {
    // (its canvas goes with the exit)
  }
}

/** Whether two areas are the same. */
export const sameArea = (a: Area, b: Area): boolean => {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
};
