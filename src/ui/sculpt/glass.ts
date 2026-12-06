// Glass and the liquid in it, shaded a sample at a time: an orb as a sphere seen from in front (dark toward its
// rim, lit from within at its foot, an emblem sunk in the liquid, one small hot glint on the glass) and a bar as
// a tube seen from its side. Beside `light.ts`, which lights the metal round them. Plain arrays, no canvas.

/** Red, green, blue (0 to 255). */
export type Rgb = readonly [number, number, number];

/** A liquid's colours. */
export interface GlassHue {
  /** at the sphere's rim, nearly black */
  rim: Rgb;
  /** its deep body, its lit body and the pale sheen across its upper half */
  deep: Rgb;
  body: Rgb;
  sheen: Rgb;
  /** the light gathered at its foot */
  glow: Rgb;
}

const mix = (a: number, b: number, share: number): number => a + (b - a) * share;
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** 0 under `from`, 1 over `to`, eased between. */
function eased(from: number, to: number, value: number): number {
  const share = clamp01((value - from) / (to - from));
  return share * share * (3 - 2 * share);
}

/** A sphere's face `size` samples across, each sample inside it painted by `paint` (which writes red, green, blue
 *  and alpha, 0 to 1, into `into`). */
function sphere(
  size: number, paint: (u: number, v: number, depth: number, into: Float32Array) => void,
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const into = new Float32Array(4);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5 - half) / half;
      const v = (y + 0.5 - half) / half;
      const off = Math.hypot(u, v);
      const edge = clamp01((1 - off) * half + 0.5);
      if (edge <= 0) continue;
      paint(u, v, Math.sqrt(Math.max(0, 1 - off * off)), into);
      const out = (y * size + x) * 4;
      pixels[out] = into[0] * 255;
      pixels[out + 1] = into[1] * 255;
      pixels[out + 2] = into[2] * 255;
      pixels[out + 3] = into[3] * edge * 255;
    }
  }
  return pixels;
}

/** An orb full of its liquid, `size` samples across, `emblem` sunk in it: a picture `size` across too (red, green,
 *  blue, alpha), swollen with the sphere's face and lit through by the glow at the liquid's foot. */
export function liquidSphere(size: number, hue: GlassHue, emblem?: Uint8ClampedArray): Uint8ClampedArray {
  const half = size / 2;
  return sphere(size, (u, v, depth, into) => {
    // (the body: deep toward the rim, where the glass turns away and the liquid is seen through more of itself)
    const off = Math.hypot(u, v);
    const facing = 0.3 + 0.7 * depth * depth;
    const dark = eased(0.58, 1, off);
    const sheen = eased(0.1, 1.1, -v * 0.85 - u * 0.5) * depth * 0.5;
    // (the light gathered at its foot)
    const glow = Math.exp(-(u - 0.04) * (u - 0.04) * 3 - (v - 0.74) * (v - 0.74) * 8.5) * (0.3 + 0.7 * depth);
    // (the emblem swells with the sphere's face, a shade darker than the liquid, lit along its foot by the glow)
    const swell = 1 / (0.8 + 0.2 * depth);
    const ex = Math.round(half + u * swell * half - 0.5);
    const ey = Math.round(half + v * swell * half - 0.5);
    const inside = emblem !== undefined && ex >= 0 && ey >= 0 && ex < size && ey < size;
    const from = inside ? (ey * size + ex) * 4 : 0;
    const sunk = inside ? emblem[from + 3] / 255 : 0;
    for (let part = 0; part < 3; part++) {
      let value = mix(mix(hue.deep[part], hue.body[part], facing), hue.rim[part], dark * 0.92);
      value = mix(value, hue.sheen[part], sheen * (1 - dark * 0.6));
      if (inside) value = mix(value, emblem[from + part] * (1 - dark * 0.5), sunk * 0.9);
      value += (hue.glow[part] - value * 0.3) * glow * (1 - sunk * 0.3) * 1.2;
      into[part] = clamp01(value / 255);
    }
    into[3] = 1;
  });
}

/** The top of an orb's liquid seen from a little above, `w` by `h` samples: an ellipse of its light, paler toward
 *  its far edge, deep where it meets the glass at its two ends (which fade into it), a thin bright lip along its
 *  near edge. Drawn stretched as wide as the glass is at the liquid's height. */
export function liquidSurface(w: number, h: number, hue: GlassHue): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(w * h * 4);
  const fine = Math.min(w, h) / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w) * 2 - 1;
      const v = ((y + 0.5) / h) * 2 - 1;
      const off = Math.hypot(u, v);
      const edge = clamp01((1 - off) * fine + 0.5);
      if (edge <= 0) continue;
      const far = eased(0.5, -1, v);
      const ends = eased(0.5, 1, Math.abs(u));
      const lip = eased(0.74, 0.96, off) * eased(-0.1, 0.6, v) * (1 - ends);
      const out = (y * w + x) * 4;
      for (let part = 0; part < 3; part++) {
        let value = mix(hue.body[part], hue.sheen[part], 0.1 + 0.45 * far);
        value = mix(value, hue.deep[part], ends * 0.75);
        value = mix(value, Math.min(255, hue.sheen[part] + 56), lip * 0.85);
        pixels[out + part] = value;
      }
      pixels[out + 3] = edge * 255;
    }
  }
  return pixels;
}

/** An orb's glass with no liquid in it: dark, tinted with its hue toward its middle. */
export function emptySphere(size: number, hue: GlassHue): Uint8ClampedArray {
  return sphere(size, (u, v, depth, into) => {
    const lift = 0.24 + 0.6 * depth * eased(-1.2, 0.9, v);
    for (let part = 0; part < 3; part++) into[part] = clamp01((7 + hue.deep[part] * lift) / 255);
    into[3] = 1;
  });
}

/** What lies on an orb's glass, over its liquid: one small hot glint with its bloom, a thin sheen along the upper
 *  left, a rim of the liquid's light along the lower right, and the ring's shadow across the upper left. */
export function sphereShine(size: number, hue: GlassHue): Uint8ClampedArray {
  return sphere(size, (u, v, depth, into) => {
    const off = Math.hypot(u, v);
    const fromGlint = (u - 0.34) * (u - 0.34) + (v + 0.6) * (v + 0.6);
    const glint = 1.4 * Math.exp(-fromGlint / 0.006) + 0.34 * Math.exp(-fromGlint / 0.045);
    const turn = Math.atan2(v, u);
    const along = (centre: number, wide: number): number => {
      const apart = Math.atan2(Math.sin(turn - centre), Math.cos(turn - centre));
      return Math.exp(-(apart * apart) / (wide * wide));
    };
    const band = (radius: number, thin: number): number => Math.exp(-((off - radius) * (off - radius)) / (thin * thin));
    const sheen = 0.2 * band(0.84, 0.05) * along(-2.45, 0.55);
    const rim = 0.38 * band(0.95, 0.035) * along(0.75, 0.7);
    const shadow = 0.6 * eased(0.72, 1, off) * along(-2.3, 1.1);
    const white = clamp01(glint + sheen);
    const light = white + rim;
    const alpha = clamp01(light + shadow * (1 - light));
    for (let part = 0; part < 3; part++) {
      const lit = white * 255 + rim * hue.glow[part];
      into[part] = alpha > 0 ? clamp01(lit / (alpha * 255)) : 0;
    }
    into[3] = alpha * (0.35 + 0.65 * Math.min(1, depth * 3 + 0.4));
  });
}

/** A bar's liquid seen from the side, top to bottom in `count` samples (red, green, blue, alpha a sample): a dark
 *  lip under its rail, a bright streak just below, the body falling dark toward its lower half, a line of light
 *  along its foot. */
export function tubeColumn(count: number, hue: GlassHue): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const v = ((i + 0.5) / count) * 2 - 1;
    const lip = eased(-0.9, -1, v) + eased(0.94, 1, v);
    const streak = Math.exp(-((v + 0.8) * (v + 0.8)) / 0.003);
    const body = eased(0.55, -0.95, v);
    const foot = Math.exp(-((v - 0.84) * (v - 0.84)) / 0.004);
    for (let part = 0; part < 3; part++) {
      let value = mix(hue.rim[part] * 0.5 + hue.deep[part] * 0.5, hue.body[part] * 1.25, body * body);
      value = mix(value, hue.sheen[part] * 1.2, streak * 0.9);
      value += (hue.body[part] * 0.9 + hue.glow[part] * 0.1) * foot * 0.75;
      value *= 1 - lip * 0.75;
      pixels[i * 4 + part] = value;
    }
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}

/** A bar's glass with no liquid in it, top to bottom in `count` samples: dark, a breath of its hue along its upper
 *  half, a lip under each rail. */
export function emptyTube(count: number, hue: GlassHue): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const v = ((i + 0.5) / count) * 2 - 1;
    const lip = eased(-0.9, -1, v) + eased(0.94, 1, v);
    const lift = 0.14 + 0.2 * eased(0.6, -0.9, v);
    for (let part = 0; part < 3; part++) pixels[i * 4 + part] = (6 + hue.deep[part] * lift) * (1 - lip * 0.75);
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}

/** The health's liquid. */
export const BLOOD: GlassHue = {
  rim: [24, 1, 4], deep: [88, 5, 14], body: [172, 18, 30], sheen: [196, 74, 84], glow: [222, 132, 70],
};

/** The energy's liquid. */
export const TIDE: GlassHue = {
  rim: [1, 14, 18], deep: [4, 60, 70], body: [14, 132, 146], sheen: [84, 196, 204], glow: [150, 240, 232],
};
