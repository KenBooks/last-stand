// Facelab's analysis: a picture as numbers (what OpenCV's arrays were to the Python stages), read from and written to
// PNG or JPEG through the page's own decoder and canvas. Colour pictures are RGB (OpenCV's were BGR: a port of a
// channel index or a colour swaps 0 and 2). A picture made of bytes (`bytes`) rounds and clamps what is written into
// it to 0..255, as an 8-bit array does (its values are held as bytes, a quarter of a float's memory: the reference
// zoomed 4x for the appearance's morph is 25 million pixels); a float one keeps its values.

/** A picture's values: bytes for a picture of bytes, else floats. */
export type Pixels = Uint8ClampedArray | Float32Array;

/** A picture: `channels` values a pixel, row by row from the top. */
export class Picture {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly data: Pixels;
  /** whether it holds bytes (0..255, whole), as an 8-bit image does */
  readonly bytes: boolean;

  constructor(width: number, height: number, channels: number, bytes = true, data?: Pixels) {
    this.width = width;
    this.height = height;
    this.channels = channels;
    this.bytes = bytes;
    const count = width * height * channels;
    this.data = data ?? (bytes ? new Uint8ClampedArray(count) : new Float32Array(count));
  }

  /** a picture of one value everywhere (or one colour) */
  static filled(width: number, height: number, value: number | number[], bytes = true): Picture {
    const colour = typeof value === 'number' ? [value] : value;
    const picture = new Picture(width, height, colour.length, bytes);
    for (let i = 0; i < picture.data.length; i++) picture.data[i] = colour[i % colour.length];
    return picture;
  }

  /** the value of channel `c` at column `x`, row `y` */
  at(x: number, y: number, c = 0): number {
    return this.data[(y * this.width + x) * this.channels + c];
  }

  /** sets channel `c` at column `x`, row `y` (rounded and clamped in a picture of bytes) */
  set(x: number, y: number, c: number, value: number): void {
    this.data[(y * this.width + x) * this.channels + c] = value;
  }

  /** whether (x, y) is inside it */
  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** a copy */
  clone(): Picture {
    return new Picture(this.width, this.height, this.channels, this.bytes, this.data.slice());
  }

  /** the same values as floats (what `astype(np.float32)` makes) */
  asFloat(): Picture {
    return new Picture(this.width, this.height, this.channels, false, Float32Array.from(this.data));
  }

  /** one channel alone */
  channel(c: number): Picture {
    const out = new Picture(this.width, this.height, 1, this.bytes);
    for (let i = 0; i < out.data.length; i++) out.data[i] = this.data[i * this.channels + c];
    return out;
  }

  /** every value through `fn` (a picture of floats, unless `bytes`) */
  map(fn: (value: number, index: number) => number, bytes = false): Picture {
    const out = new Picture(this.width, this.height, this.channels, bytes);
    for (let i = 0; i < out.data.length; i++) out.data[i] = fn(this.data[i], i);
    return out;
  }
}

/** A value rounded and clamped to a byte, as OpenCV saturates. */
export function toByte(value: number): number {
  if (!(value > 0)) return 0;
  return value >= 255 ? 255 : Math.round(value);
}

/**
 * The rows `y0..y1` and columns `x0..x1` (ends exclusive), clamped to the picture as numpy's slicing clamps them (a
 * negative start counted as 0 here: every caller clamps it so first).
 */
export function crop(picture: Picture, x0: number, y0: number, x1: number, y1: number): Picture {
  const left = Math.max(0, Math.min(picture.width, x0));
  const top = Math.max(0, Math.min(picture.height, y0));
  const right = Math.max(left, Math.min(picture.width, x1));
  const bottom = Math.max(top, Math.min(picture.height, y1));
  const out = new Picture(right - left, bottom - top, picture.channels, picture.bytes);
  const rowLength = out.width * picture.channels;
  for (let y = 0; y < out.height; y++) {
    const from = ((top + y) * picture.width + left) * picture.channels;
    out.data.set(picture.data.subarray(from, from + rowLength), y * rowLength);
  }
  return out;
}

/** The picture mirrored left to right. */
export function flipLeftRight(picture: Picture): Picture {
  const out = new Picture(picture.width, picture.height, picture.channels, picture.bytes);
  const channels = picture.channels;
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      for (let c = 0; c < channels; c++) {
        out.data[(y * picture.width + x) * channels + c] = picture.at(picture.width - 1 - x, y, c);
      }
    }
  }
  return out;
}

/** Pictures side by side, top-aligned, each as tall as the first (as np.concatenate(axis=1)). */
export function besideEachOther(pictures: Picture[]): Picture {
  const height = pictures[0].height;
  const channels = pictures[0].channels;
  const width = pictures.reduce((sum, picture) => sum + picture.width, 0);
  const out = new Picture(width, height, channels, pictures[0].bytes);
  let left = 0;
  for (const picture of pictures) {
    if (picture.height !== height || picture.channels !== channels) throw new Error('besideEachOther: unlike pictures');
    for (let y = 0; y < height; y++) {
      const from = y * picture.width * channels;
      out.data.set(picture.data.subarray(from, from + picture.width * channels), (y * width + left) * channels);
    }
    left += picture.width;
  }
  return out;
}

/** Pictures one above the other, each as wide as the first (as np.concatenate(axis=0)). */
export function aboveEachOther(pictures: Picture[]): Picture {
  const width = pictures[0].width;
  const channels = pictures[0].channels;
  const height = pictures.reduce((sum, picture) => sum + picture.height, 0);
  const out = new Picture(width, height, channels, pictures[0].bytes);
  let top = 0;
  for (const picture of pictures) {
    if (picture.width !== width || picture.channels !== channels) throw new Error('aboveEachOther: unlike pictures');
    out.data.set(picture.data, top * width * channels);
    top += picture.height;
  }
  return out;
}

/** The picture widened to `width` with `colour` on its right. */
export function padRight(picture: Picture, width: number, colour: number[]): Picture {
  if (picture.width >= width) return picture;
  const filler = Picture.filled(width - picture.width, picture.height, colour, picture.bytes);
  return besideEachOther([picture, filler]);
}

/** Lightness as OpenCV's grey: 0.299 R + 0.587 G + 0.114 B. */
export function toGrey(picture: Picture): Picture {
  if (picture.channels === 1) return picture;
  const out = new Picture(picture.width, picture.height, 1, picture.bytes);
  for (let i = 0; i < out.data.length; i++) {
    out.data[i] = 0.299 * picture.data[i * 3] + 0.587 * picture.data[i * 3 + 1] + 0.114 * picture.data[i * 3 + 2];
  }
  return out;
}

/** A grey picture as a colour one (each channel the grey). */
export function greyToColour(picture: Picture): Picture {
  if (picture.channels === 3) return picture;
  const out = new Picture(picture.width, picture.height, 3, picture.bytes);
  for (let i = 0; i < picture.data.length; i++) out.data.fill(picture.data[i], i * 3, i * 3 + 3);
  return out;
}

/**
 * A picture of bytes as OpenCV's 8-bit HSV: hue 0..180 (degrees halved), saturation and value 0..255.
 */
export function toHsv(picture: Picture): Picture {
  const out = new Picture(picture.width, picture.height, 3, true);
  for (let i = 0; i < picture.width * picture.height; i++) {
    const red = picture.data[i * 3];
    const green = picture.data[i * 3 + 1];
    const blue = picture.data[i * 3 + 2];
    const value = Math.max(red, green, blue);
    const spread = value - Math.min(red, green, blue);
    const saturation = value > 0 ? (255 * spread) / value : 0;
    let hue = 0;
    if (spread > 0) {
      if (value === red) hue = (60 * (green - blue)) / spread;
      else if (value === green) hue = 120 + (60 * (blue - red)) / spread;
      else hue = 240 + (60 * (red - green)) / spread;
      if (hue < 0) hue += 360;
    }
    out.data[i * 3] = toByte(hue / 2) % 180;
    out.data[i * 3 + 1] = saturation;
    out.data[i * 3 + 2] = value;
  }
  return out;
}

/** sRGB's 0..1 value made linear */
function linear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** CIELAB's f(t) */
function labCurve(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

/**
 * CIELAB under D65 of a picture's colours read as sRGB 0..255 (OpenCV's `cvtColor(img / 255, COLOR_BGR2LAB)` on
 * floats): L 0..100, a and b about -128..127.
 */
export function toLab(picture: Picture): Picture {
  const out = new Picture(picture.width, picture.height, 3, false);
  for (let i = 0; i < picture.width * picture.height; i++) {
    const red = linear(picture.data[i * 3] / 255);
    const green = linear(picture.data[i * 3 + 1] / 255);
    const blue = linear(picture.data[i * 3 + 2] / 255);
    const x = (0.412453 * red + 0.35758 * green + 0.180423 * blue) / 0.950456;
    const y = 0.212671 * red + 0.71516 * green + 0.072169 * blue;
    const z = (0.019334 * red + 0.119193 * green + 0.950227 * blue) / 1.088754;
    const fy = labCurve(y);
    out.data[i * 3] = y > 0.008856 ? 116 * fy - 16 : 903.3 * y;
    out.data[i * 3 + 1] = 500 * (labCurve(x) - fy);
    out.data[i * 3 + 2] = 200 * (fy - labCurve(z));
  }
  return out;
}

/** Weighted sum of two pictures alike in size (cv2.addWeighted). */
export function blend(first: Picture, firstWeight: number, second: Picture, secondWeight: number): Picture {
  const out = new Picture(first.width, first.height, first.channels, first.bytes);
  for (let i = 0; i < out.data.length; i++) {
    out.data[i] = first.data[i] * firstWeight + second.data[i] * secondWeight;
  }
  return out;
}
