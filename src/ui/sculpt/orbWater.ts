// A live strip across a spherical glass. Only the moving part is rasterised.
// Lengths normalised to the diameter let this run at any HUD scale.
export const BAND = 0.46;
const sat = (n: number): number => Math.max(0, Math.min(1, n));

/** z runs from the back of the disc towards the viewer. Both signed modes
 *  displace the same surface, with the rim pulled up by the glass. */
export function waterHeight(x: number, z: number, roll: number, pitch: number): number {
  const r2 = x * x + z * z;
  const wave = (roll * x - pitch * z) * (1 - 0.39 * r2);
  const ripple = Math.sin(7 * x + 3 * z + roll) * Math.cos(4 * z - 2 * pitch);
  const cross = Math.sin(15 * x + 5 * z - pitch) * Math.sin(9 * z + 2 * roll);
  return 0.36 * wave + 0.045 * ripple + 0.014 * cross + 0.04 * r2 ** 8;
}

/** Project a chord through the disc from back to front. The two rims can
 *  trade places on screen as the near side rises. Shade the visible spans
 *  between them, including the crest in the middle and the cut it covers.
 *  No time steps or angle bins in the image. All samples use the current
 *  spring state, including the subpixel coverage of both reflections. */
export function paintWater(pixels: Uint8ClampedArray, w: number, h: number, red: boolean,
  fill: number, roll: number, pitch: number, rising: number, time = 0): void {
  pixels.fill(0);
  if (fill <= 0 || fill >= 1) return;
  const radius = Math.sqrt(fill * (1 - fill));
  const scale = h / BAND;
  const middle = 0.5 - fill;
  const depth = Math.min(radius, 1.85 * (0.5 - Math.abs(middle))) * scale;
  const blur = Math.max(0.65, scale * 0.008);
  const reach = blur * 4;
  const agitation = sat(Math.abs(roll) + Math.abs(pitch) + rising * 3);
  const start = Math.max(0, Math.ceil((0.5 - radius) * w - 0.5));
  const end = Math.min(w, Math.ceil((0.5 + radius) * w - 0.5));
  for (let i = start; i < end; i++) {
    const across = (i + 0.5) / w - 0.5;
    const x = across / radius;
    const z = Math.sqrt(Math.max(0, 1 - x * x));
    // The front and back rims meet at the glass. Keep the entire lit lip,
    // including its halo, inside the chord of the sphere at this column.
    const wall = Math.sqrt(0.25 - across * across);
    const lift = depth * Math.min(1, z * 1.6);
    const back = -depth * z * 0.11 - lift * waterHeight(x, -z, roll, pitch);
    const mid = -lift * waterHeight(x, 0, roll, pitch);
    const front = depth * z * 0.11 - lift * waterHeight(x, z, roll, pitch);
    const low = Math.min(0, back, front, mid);
    const high = Math.max(0, back, front, mid);
    const first = Math.max(0, Math.ceil(h / 2 - 0.5 + Math.max(low - reach, (-wall - middle) * scale)));
    const last = Math.min(h, Math.ceil(h / 2 - 0.5 + Math.min(high + reach, (wall - middle) * scale)));
    // Tilt of the near face changes the reflected light. The contact line
    // brightens on the side catching the wave, including during a reversal.
    const slope = (front - mid) / Math.max(1, depth * z);
    const sheen = 0.32 / (1 + 120 * (slope - 0.05) ** 2);
    const edge = 1 + 0.45 * Math.sin(15 * x + slope + pitch * 3) + rising * 0.25;
    const fade = sat(z * 5) * sat(depth / 6);
    for (let j = first; j < last; j++) {
      const y = j + 0.5 - h * 0.5;
      const near = (front - y) / blur, far = (back - y) / blur;
      const crest = (mid - y) / blur;
      const glint = 1.22 * edge / (1 + near * near) + 0.58 / (1 + far * far)
        + sheen / (1 + crest * crest * 0.38);
      const body = sat(0.5 - near);
      const glow = glint * glint;
      const p = (j * w + i) * 4;
      pixels[p] = red ? 14 + 31 * body + 410 * glint : 3 + 108 * glow * glint;
      pixels[p + 1] = red ? 3 + 60 * glow * glint : 9 + 16 * body + 294 * glint;
      pixels[p + 2] = red ? 8 + 70 * glow : 14 + 24 * body + 373 * glint;
      pixels[p + 3] = 255 * fade * sat(1 - Math.max(low - y, y - high) / reach)
        * sat((wall - Math.abs(middle + y / scale)) * scale);
    }
  }
  if (!agitation) return;
  // Small bubbles ride the return flow, fading as the surge settles. Check
  // the wall at each pixel, including those on the outer edge of a bubble.
  for (let b = 0; b < 11; b++) {
    const age = (time * (0.84 + (b % 4) * 0.17) + b * 0.618) % 1;
    const x = Math.sin(b * 15.2 + age * 0.42) * 0.82;
    const z = Math.sqrt(1 - x * x);
    const cx = (0.5 + x * radius) * w;
    const cy = h / 2 + depth * (0.11 * z - waterHeight(x, z, roll, pitch) + 0.35 * (1 - age));
    const size = 0.8 + scale * 0.008 * (1 + b % 3);
    const brightness = Math.sin(age * Math.PI) * agitation * sat(depth / 12);
    for (let j = Math.max(0, Math.floor(cy - size)); j < Math.min(h, cy + size); j++) {
      for (let i = Math.max(0, Math.floor(cx - size)); i < Math.min(w, cx + size); i++) {
        const dy = middle + (j + 0.5 - h / 2) / scale;
        if (((i + 0.5) / w - 0.5) ** 2 + dy * dy >= 0.25) continue;
        const dx = (i + 0.5 - cx) / size, gap = (j + 0.5 - cy) / size;
        const rim = sat(1 - Math.abs(dx * dx + gap * gap - 0.38) * 2.2);
        const light = brightness * rim * (0.5 - gap * 0.38);
        const p = (j * w + i) * 4;
        pixels[p] += (red ? 255 : 120) * light;
        pixels[p + 1] += (red ? 148 : 243) * light;
        pixels[p + 2] += (red ? 110 : 255) * light;
        pixels[p + 3] += 220 * light;
      }
    }
  }
}
