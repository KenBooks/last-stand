// The worker projects a circular water surface from slightly above. The solver
// supplies the two instantaneous standing wave amplitudes, never a playback time.
export const WAVE = { cols: 11, rows: 5, w: 60, h: 24 };
export const EDDY = { cols: 4, rows: 4, w: 26, h: 26 };
const sat = (v: number): number => Math.max(0, Math.min(1, v));

/** Height on a unit disc. z runs from the far wall towards the eye. Both
 *  signed modes act on the same water, including at a diagonal. Their sum
 *  integrates to zero across the bowl. The glass pulls up a narrow meniscus. */
export function waterHeight(x: number, z: number, roll: number, pitch: number): number {
  const r2 = x * x + z * z;
  const wave = (roll * x - pitch * z) * (1 - 0.39 * r2);
  const cross = Math.sin(x * 7 + 3 * z + roll) * Math.cos(4 * z - 2 * pitch);
  const ripple = Math.sin(15 * x + 5 * z - pitch) * Math.sin(9 * z + 2 * roll);
  return 0.36 * wave + 0.045 * cross + 0.014 * ripple + 0.04 * r2 ** 8;
}

/** Project height samples along a chord from back to front. When the crest
 *  hides part of the far face, the nearest span wins. The reflection comes
 *  from the surface normal, independent of the bright front contact line. */
function waterColumn(pixels: Uint8ClampedArray, offset: number, stride: number, height: number,
  x: number, roll: number, pitch: number, red: boolean): void {
  const radius = Math.sqrt(1 - x * x);
  const spans = Math.ceil(2 * radius * height);
  const dz = 2 * radius / spans;
  // The two ends converge at the edge of the glass. Taper the projected
  // displacement there so the raised side can't poke through the sphere.
  const lens = Math.min(1, radius * 1.55);
  const project = (z: number, level: number) => height * (0.5 + (z * 0.104 - level * lens) / 0.86);
  const rim = (z: number) => project(z, waterHeight(x, z, roll, pitch));
  const back = rim(-radius), front = rim(radius);
  const ink = (y: number, glow: number, body: number, alpha: number) => {
    const p = offset + stride * y;
    pixels[p] = red ? 14 + 31 * body + 415 * glow : 3 + 109 * glow ** 3;
    pixels[p + 1] = red ? 3 + 62 * glow ** 3 : 9 + 16 * body + 295 * glow;
    pixels[p + 2] = red ? 8 + 74 * glow ** 2 : 14 + 24 * body + 373 * glow;
    pixels[p + 3] = 255 * sat(alpha) * sat(radius * 5);
  };
  // Fill between the original horizontal cut and the projected liquid.
  for (let y = 1; y < height - 1; y++) {
    const v = y + 0.5;
    const below = v > front;
    const near = Math.abs(v - front), far = Math.abs(v - back);
    const edge = Math.max(0, v - Math.max(front, height / 2), Math.min(back, height / 2) - v);
    const gleam = Math.exp(-near * near * 1.7) * 1.45 + Math.exp(-far * far * 2) * 0.68;
    ink(y, gleam, below ? 1 : 0, 1.1 - edge / (height * 0.17));
  }
  let last = waterHeight(x, -radius, roll, pitch);
  let start = project(-radius, last);
  for (let i = 1; i <= spans; i++) {
    const z = i * dz - radius;
    const level = waterHeight(x, z, roll, pitch);
    const end = project(z, level);
    const low = Math.max(1, Math.ceil(Math.min(start, end) - 0.5));
    const high = Math.min(height - 1, Math.ceil(Math.max(start, end) - 0.5));
    if (low < high) {
      const nz = (level - last) / dz;
      const nx = (waterHeight(x + 0.008, z, roll, pitch) - level) / 0.008;
      const highlight = Math.exp(-38 * ((nx + 0.12) ** 2 + (nz - 0.06) ** 2));
      for (let y = low; y < high; y++) {
        const lip = Math.exp(-1.7 * (front - y - 0.5) ** 2);
        const rear = Math.exp(-2 * (back - y - 0.5) ** 2);
        const edge = 1 + 0.48 * Math.sin(15 * x + nx + pitch * 3);
        const fresnel = Math.min(1, Math.abs(nz - 0.104) * 2);
        ink(y, 0.03 + 0.75 * highlight + 0.13 * fresnel + 1.48 * edge * lip + 0.67 * rear, 0.34, 1);
      }
    }
    last = level;
    start = end;
  }
}

export function waterSheet(waves: boolean, red: boolean, ratio: number) {
  const plan = waves ? WAVE : EDDY;
  const width = Math.ceil(plan.w * ratio), height = Math.ceil(plan.h * ratio);
  const w = width * plan.cols, h = height * plan.rows;
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < plan.rows; row++) {
    for (let col = 0; col < plan.cols; col++) {
      const tilt = 2 * col / (plan.cols - 1) - 1;
      const surge = 2 * row / (plan.rows - 1) - 1;
      const t = (row * plan.cols + col) / (plan.rows * plan.cols);
      for (let x = 1; x < width - 1; x++) {
        const u = (x + 0.5) * 2 / width - 1;
        if (waves) {
          const offset = (row * height * w + col * width + x) * 4;
          waterColumn(pixels, offset, w * 4, height, u, tilt, surge, red);
          continue;
        }
        for (let y = 1; y < height - 1; y++) {
          const v = (y + 0.5) * 2 / height - 1;
          const p = ((row * height + y) * w + col * width + x) * 4;
          const radius = Math.hypot(u, v);
          if (radius > 0.96) continue;
          const angle = Math.atan2(v, u);
          const swirl = (1 + Math.sin(angle * 3 + radius * 15 - 2 * Math.PI * t)) * 0.5;
          let light = swirl ** 4 * sat((0.94 - radius) * 5) * radius;
          for (let i = 0; i < 5; i++) {
            const age = (t + i / 5) % 1;
            const x0 = Math.sin(i * 11 + age * 1.2) * 0.5;
            const dist = Math.hypot(u - x0, v - 0.7 + age * 1.5);
            light += sat(1 - dist * 12) * Math.sin(Math.PI * age);
          }
          pixels[p] = red ? 255 : 124;
          pixels[p + 1] = red ? 142 : 242;
          pixels[p + 2] = red ? 89 : 255;
          pixels[p + 3] = 255 * sat(light);
        }
      }
    }
  }
  return { w, h, pixels };
}
