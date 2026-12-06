// A relief lit (`relief.ts`): each sample's slope read off the heights, then shaded as polished metal under one
// light from the upper left with a warm bounce from below, darkened in its hollows and where a higher piece
// stands between it and the light, its shadow thrown on the ground round it. The picture's colours all come
// from here: a piece's highlights and darks are its form's.

import type { Relief } from './relief.ts';

/** A colour ramp's stop: how lit (0 to 1), then red, green, blue (0 to 255). */
export type Stop = readonly [number, number, number, number];

/** How a material takes the light. */
export interface Look {
  /** its colour from unlit to fully lit */
  ramp: readonly Stop[];
  /** its highlight: how tight (a power), how strong, its colour */
  shine: number;
  gloss: number;
  glint: readonly [number, number, number];
  /** how much of its light is the key's, the bounce's and the room's */
  key: number;
  bounce: number;
  room: number;
}

/** The light a relief is lit by. */
export interface Lighting {
  /** toward the key light and toward the bounce (unit vectors; y down, z toward the eye) */
  key: readonly [number, number, number];
  bounce: readonly [number, number, number];
  /** how deep a hollow darkens, over how wide a neighbourhood (px of the art) */
  hollow: number;
  hollowWide: number;
  /** how far a piece's shadow is thrown (px of the art) and how dark it is on metal and on the ground */
  thrown: number;
  shade: number;
  groundShade: number;
  /** the dark gathered on the ground against a piece: how wide (px of the art) and how dark */
  contactWide: number;
  contact: number;
}

const unit = (x: number, y: number, z: number): [number, number, number] => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

/** The bar's light: from the upper left and a little toward the eye, a bounce from below. */
export const STUDIO: Lighting = {
  key: unit(-0.42, -0.68, 0.6),
  bounce: unit(0.25, 0.8, 0.45),
  hollow: 0.55,
  hollowWide: 2.5,
  thrown: 7,
  shade: 0.6,
  groundShade: 0.55,
  contactWide: 1.6,
  contact: 0.85,
};

/** the steepest slope a sample is lit as (a wall's is endless) */
const STEEPEST = 2.6;

/** `values` blurred by a box `radius` samples to each side, across then down, twice. */
function blurred(values: Float32Array, w: number, h: number, radius: number): Float32Array {
  let from = values;
  for (let pass = 0; pass < 2; pass++) {
    const across = new Float32Array(w * h);
    for (let y = 0; y < h; y++) boxRun(from, across, y * w, 1, w, radius);
    const down = new Float32Array(w * h);
    for (let x = 0; x < w; x++) boxRun(across, down, x, w, h, radius);
    from = down;
  }
  return from;
}

/** One row or column of a box blur: `count` samples from `start`, `stride` apart. */
function boxRun(
  from: Float32Array, into: Float32Array, start: number, stride: number, count: number, radius: number,
): void {
  let sum = 0;
  for (let i = -radius; i <= radius; i++) sum += from[start + Math.min(count - 1, Math.max(0, i)) * stride];
  const span = radius * 2 + 1;
  for (let i = 0; i < count; i++) {
    into[start + i * stride] = sum / span;
    const leaves = Math.max(0, i - radius);
    const enters = Math.min(count - 1, i + radius + 1);
    sum += from[start + enters * stride] - from[start + leaves * stride];
  }
}

/** A ramp's colour at `lit` (0 to 1), written into `into`. */
function rampAt(ramp: readonly Stop[], lit: number, into: Float32Array): void {
  let upper = 1;
  while (upper < ramp.length - 1 && ramp[upper][0] < lit) upper++;
  const low = ramp[upper - 1];
  const high = ramp[upper];
  const share = Math.min(1, Math.max(0, (lit - low[0]) / (high[0] - low[0])));
  for (let part = 0; part < 3; part++) into[part] = low[part + 1] + (high[part + 1] - low[part + 1]) * share;
}

/** How much of the key light a sample at (`x`, `y`) standing `height` high loses to what stands toward the light. */
function shadowed(relief: Relief, x: number, y: number, height: number, light: Lighting): number {
  const [lx, ly, lz] = light.key;
  const flat = Math.hypot(lx, ly);
  const rise = lz / flat;
  const steps = Math.ceil(light.thrown * relief.k);
  let lost = 0;
  for (let step = 1; step <= steps; step++) {
    const sx = Math.round(x + (lx / flat) * step);
    const sy = Math.round(y + (ly / flat) * step);
    if (sx < 0 || sy < 0 || sx >= relief.w || sy >= relief.h) break;
    const over = relief.height[sy * relief.w + sx] - (height + rise * step);
    if (over <= 0) continue;
    const fade = 1 - step / (steps + 1);
    lost = Math.max(lost, Math.min(1, over / relief.k) * fade);
  }
  return lost;
}

/** The relief lit: its picture at a sample a pixel, as red, green, blue and alpha (not multiplied). */
export function lit(
  relief: Relief, looks: Readonly<Record<number, Look>>, light: Lighting = STUDIO,
): Uint8ClampedArray {
  const { w, h, k, height, cover, material } = relief;
  const pixels = new Uint8ClampedArray(w * h * 4);
  const around = blurred(height, w, h, Math.max(1, Math.round(light.hollowWide * k)));
  const nearby = blurred(cover, w, h, Math.max(1, Math.round(light.contactWide * k)));
  const [kx, ky, kz] = light.key;
  const [bx, by, bz] = light.bounce;
  const [hx, hy, hz] = unit(kx, ky, kz + 1);
  const colour = new Float32Array(3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = y * w + x;
      const out = at * 4;
      const covered = cover[at];
      const thrown = shadowed(relief, x, y, covered > 0 ? height[at] : 0, light);
      // (the ground: the shadow thrown on it and the dark gathered against the piece, a little under it)
      const below = nearby[Math.max(0, y - Math.round(k)) * w + x];
      const ground = 1 - (1 - light.contact * Math.min(1, below * 1.4)) * (1 - light.groundShade * thrown);
      if (covered <= 0) {
        pixels[out + 3] = ground * 255;
        continue;
      }
      const look = looks[material[at]];
      const left = height[y * w + Math.max(0, x - 1)];
      const right = height[y * w + Math.min(w - 1, x + 1)];
      const up = height[Math.max(0, y - 1) * w + x];
      const down = height[Math.min(h - 1, y + 1) * w + x];
      const sx = Math.max(-STEEPEST, Math.min(STEEPEST, (right - left) * 0.5));
      const sy = Math.max(-STEEPEST, Math.min(STEEPEST, (down - up) * 0.5));
      const length = Math.hypot(sx, sy, 1);
      const nx = -sx / length;
      const ny = -sy / length;
      const nz = 1 / length;
      const hollow = 1 / (1 + light.hollow * Math.max(0, (around[at] - height[at]) / k));
      const seen = 1 - light.shade * thrown;
      const key = Math.max(0, nx * kx + ny * ky + nz * kz);
      const bounce = Math.max(0, nx * bx + ny * by + nz * bz);
      const glance = Math.max(0, nx * hx + ny * hy + nz * hz);
      const shade = (look.room + look.key * key * key * key * seen + look.bounce * bounce * bounce) * hollow;
      rampAt(look.ramp, shade, colour);
      const glint = look.gloss * Math.pow(glance, look.shine) * seen * hollow;
      const alpha = covered + (1 - covered) * ground;
      for (let part = 0; part < 3; part++) {
        const value = colour[part] + look.glint[part] * glint;
        pixels[out + part] = (value * covered) / alpha;
      }
      pixels[out + 3] = alpha * 255;
    }
  }
  return pixels;
}

/** A picture `w` by `h` shrunk `by` times each way (whole), its samples averaged. */
export function shrunk(pixels: Uint8ClampedArray, w: number, h: number, by: number): Uint8ClampedArray {
  const across = Math.floor(w / by);
  const down = Math.floor(h / by);
  const small = new Uint8ClampedArray(across * down * 4);
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < by; j++) {
        for (let i = 0; i < by; i++) {
          const from = ((y * by + j) * w + x * by + i) * 4;
          const alpha = pixels[from + 3];
          sum[0] += pixels[from] * alpha;
          sum[1] += pixels[from + 1] * alpha;
          sum[2] += pixels[from + 2] * alpha;
          sum[3] += alpha;
        }
      }
      const into = (y * across + x) * 4;
      if (sum[3] > 0) {
        small[into] = sum[0] / sum[3];
        small[into + 1] = sum[1] / sum[3];
        small[into + 2] = sum[2] / sum[3];
      }
      small[into + 3] = sum[3] / (by * by);
    }
  }
  return small;
}

/** Antique gold, from its shadow to its highlight (the bar's metalwork). */
export const GOLD: Look = {
  ramp: [
    [0, 12, 7, 4], [0.1, 36, 19, 10], [0.26, 78, 46, 22], [0.42, 132, 88, 42], [0.58, 174, 124, 66],
    [0.74, 212, 166, 102], [0.9, 244, 208, 142], [1, 253, 230, 176],
  ],
  shine: 38, gloss: 0.75, glint: [255, 240, 205],
  key: 1.05, bounce: 0.34, room: 0.12,
};

/** Dark iron, what the gold is set in. */
export const IRON: Look = {
  ramp: [[0, 6, 5, 5], [0.4, 28, 23, 20], [0.8, 62, 52, 44], [1, 96, 82, 68]],
  shine: 14, gloss: 0.18, glint: [200, 180, 150],
  key: 0.8, bounce: 0.2, room: 0.08,
};

/** A jewel cut of gold: brighter than the metalwork, each facet its own tone, a hot glint. */
export const JEWEL: Look = {
  ramp: [[0, 60, 34, 14], [0.3, 150, 100, 44], [0.6, 228, 178, 92], [0.85, 255, 226, 150], [1, 255, 246, 210]],
  shine: 16, gloss: 1.1, glint: [255, 250, 225],
  key: 1.05, bounce: 0.4, room: 0.16,
};

/** Plain clay, for looking at a relief's forms without its colours. */
export const CLAY: Look = {
  ramp: [[0, 20, 20, 22], [1, 235, 232, 226]],
  shine: 20, gloss: 0.12, glint: [255, 255, 255],
  key: 0.85, bounce: 0.2, room: 0.1,
};

/** A liquid's own light on what is sunk in it: from its foot, where the glow is, with no shadow thrown round it. */
export const SUNK: Lighting = {
  key: unit(-0.1, 0.62, 0.75),
  bounce: unit(-0.3, -0.7, 0.5),
  hollow: 0.5,
  hollowWide: 2,
  thrown: 0,
  shade: 0,
  groundShade: 0,
  contactWide: 1.6,
  contact: 0.5,
};

/** What is sunk in the health's liquid: its raised lines, and the dark ground they stand on. */
export const CRIMSON: Look = {
  ramp: [[0, 26, 1, 5], [0.3, 70, 5, 12], [0.6, 132, 14, 22], [0.85, 198, 46, 42], [1, 240, 118, 84]],
  shine: 18, gloss: 0.3, glint: [255, 170, 140],
  key: 0.9, bounce: 0.25, room: 0.14,
};
/** What is sunk in the energy's liquid: its raised lines, and the dark ground they stand on. */
export const TEAL: Look = {
  ramp: [[0, 1, 18, 22], [0.3, 4, 52, 58], [0.6, 12, 108, 116], [0.85, 46, 176, 178], [1, 130, 232, 222]],
  shine: 18, gloss: 0.3, glint: [170, 255, 240],
  key: 0.9, bounce: 0.25, room: 0.14,
};
export const TEAL_GROUND: Look = {
  ramp: [[0, 1, 14, 18], [1, 4, 46, 52]],
  shine: 10, gloss: 0, glint: [0, 0, 0],
  key: 0.6, bounce: 0.2, room: 0.2,
};
export const CRIMSON_GROUND: Look = {
  ramp: [[0, 22, 1, 4], [1, 64, 5, 12]],
  shine: 10, gloss: 0, glint: [0, 0, 0],
  key: 0.6, bounce: 0.2, room: 0.2,
};
