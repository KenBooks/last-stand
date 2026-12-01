// Facelab's analysis: masks (a 0 or 1 a pixel) and the shapes filled into them: polygons, circles, rows, as OpenCV's
// fillPoly and circle filled them for the Python stages (pixel centres at whole coordinates).

import type { Point } from './geometry';
import { Picture } from './picture';

/** A mask: 1 where it is on, 0 elsewhere, row by row from the top. */
export class Mask {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number, data?: Uint8Array) {
    this.width = width;
    this.height = height;
    this.data = data ?? new Uint8Array(width * height);
  }

  /** where `test` holds of a picture's pixel index */
  static where(width: number, height: number, test: (index: number) => boolean): Mask {
    const mask = new Mask(width, height);
    for (let i = 0; i < mask.data.length; i++) mask.data[i] = test(i) ? 1 : 0;
    return mask;
  }

  /** where a one-channel picture is above `threshold` */
  static above(picture: Picture, threshold: number): Mask {
    return Mask.where(picture.width, picture.height, (i) => picture.data[i] > threshold);
  }

  /** whether it is on at column `x`, row `y` (off outside it) */
  on(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.data[y * this.width + x] === 1;
  }

  /** a copy */
  clone(): Mask {
    return new Mask(this.width, this.height, this.data.slice());
  }

  /** how many pixels are on */
  count(): number {
    let sum = 0;
    for (const value of this.data) sum += value;
    return sum;
  }

  /** whether any pixel is on */
  any(): boolean {
    return this.data.includes(1);
  }

  /** on where both are */
  and(other: Mask): Mask {
    return Mask.where(this.width, this.height, (i) => this.data[i] === 1 && other.data[i] === 1);
  }

  /** on where either is */
  or(other: Mask): Mask {
    return Mask.where(this.width, this.height, (i) => this.data[i] === 1 || other.data[i] === 1);
  }

  /** on where this is and the other isn't */
  without(other: Mask): Mask {
    return Mask.where(this.width, this.height, (i) => this.data[i] === 1 && other.data[i] === 0);
  }

  /** on where it was off */
  not(): Mask {
    return Mask.where(this.width, this.height, (i) => this.data[i] === 0);
  }

  /** the mean of a one-channel picture's values where it is on (NaN where none is) */
  meanOf(picture: Picture, channel = 0): number {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < this.data.length; i++) {
      if (!this.data[i]) continue;
      sum += picture.data[i * picture.channels + channel];
      count++;
    }
    return count ? sum / count : NaN;
  }

  /** a picture's values of `channel` where it is on, in pixel order */
  valuesOf(picture: Picture, channel = 0): Float64Array {
    const out = new Float64Array(this.count());
    let k = 0;
    for (let i = 0; i < this.data.length; i++) {
      if (this.data[i]) out[k++] = picture.data[i * picture.channels + channel];
    }
    return out;
  }

  /** the share of the box's pixels that are on (x0..x1, y0..y1, ends exclusive) */
  shareIn(x0: number, y0: number, x1: number, y1: number): number {
    let sum = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += this.data[y * this.width + x];
    return sum / Math.max(1, (x1 - x0) * (y1 - y0));
  }

  /** the columns on in row `y`, left to right */
  columnsOn(y: number): number[] {
    const out: number[] = [];
    if (y < 0 || y >= this.height) return out;
    for (let x = 0; x < this.width; x++) if (this.data[y * this.width + x]) out.push(x);
    return out;
  }

  /** the mask as a picture of bytes (1 on, 0 off, times `scale`) */
  toPicture(scale = 1): Picture {
    const picture = new Picture(this.width, this.height, 1, true);
    for (let i = 0; i < this.data.length; i++) picture.data[i] = this.data[i] * scale;
    return picture;
  }
}

/**
 * A polygon filled into a mask (even-odd, as OpenCV's fillPoly fills one outline): every pixel whose centre a row's
 * crossings span, its ends included, the corners rounded to whole pixels first.
 */
export function fillPolygon(mask: Mask, polygon: Point[]): Mask {
  const points = polygon.map(([x, y]) => [Math.round(x), Math.round(y)] as Point);
  const top = Math.max(0, Math.min(...points.map((p) => p[1])));
  const bottom = Math.min(mask.height - 1, Math.max(...points.map((p) => p[1])));
  for (let y = top; y <= bottom; y++) {
    const crossings = rowCrossings(points, y);
    for (let i = 0; i + 1 < crossings.length; i += 2) fillRow(mask, y, crossings[i], crossings[i + 1]);
    // (the outline itself is filled too, its flat edges and corners as well)
    for (let i = 0; i < points.length; i++) fillEdgeOnRow(mask, y, points[i], points[(i + 1) % points.length]);
  }
  return mask;
}

/** where a row crosses the polygon's edges, sorted (an edge counts its upper end, not its lower one) */
function rowCrossings(points: Point[], y: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const [xa, ya] = points[i];
    const [xb, yb] = points[(i + 1) % points.length];
    if (ya === yb) continue;
    const low = Math.min(ya, yb);
    const high = Math.max(ya, yb);
    if (y < low || y >= high) continue;
    out.push(xa + ((y - ya) * (xb - xa)) / (yb - ya));
  }
  return out.sort((a, b) => a - b);
}

/** the pixels of an edge that lie on row `y` (so the outline is in the fill, as OpenCV draws it) */
function fillEdgeOnRow(mask: Mask, y: number, a: Point, b: Point): void {
  if (y < Math.min(a[1], b[1]) || y > Math.max(a[1], b[1])) return;
  if (a[1] === b[1]) {
    fillRow(mask, y, Math.min(a[0], b[0]), Math.max(a[0], b[0]));
    return;
  }
  const x = a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
  // (a steep edge crosses a row at one pixel; a shallow one runs along it)
  const slope = Math.abs((b[0] - a[0]) / (b[1] - a[1]));
  fillRow(mask, y, x - slope / 2, x + slope / 2);
}

/** a row's pixels from `xa` to `xb` on */
function fillRow(mask: Mask, y: number, xa: number, xb: number): void {
  if (y < 0 || y >= mask.height) return;
  const from = Math.max(0, Math.ceil(xa - 0.5));
  const to = Math.min(mask.width - 1, Math.floor(xb + 0.5));
  for (let x = from; x <= to; x++) mask.data[y * mask.width + x] = 1;
}

/** A filled circle (OpenCV's circle with thickness -1): the pixels within `radius` of its centre, rounded. */
export function fillCircle(mask: Mask, centre: Point, radius: number): Mask {
  const cx = Math.round(centre[0]);
  const cy = Math.round(centre[1]);
  const r = Math.round(radius);
  for (let y = Math.max(0, cy - r); y <= Math.min(mask.height - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(mask.width - 1, cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) mask.data[y * mask.width + x] = 1;
    }
  }
  return mask;
}

/** A new mask with a polygon filled. */
export function polygonMask(width: number, height: number, polygon: Point[]): Mask {
  return fillPolygon(new Mask(width, height), polygon);
}

/** A new mask with a circle filled. */
export function circleMask(width: number, height: number, centre: Point, radius: number): Mask {
  return fillCircle(new Mask(width, height), centre, radius);
}
