// Baked in the bar worker. The columns are slopes, the rows are independent front/back
// displacements. Every profile crosses the cut at its ends. Opaque liquid or dark glass
// bridges the old horizontal cut to the new crest, keeping the visible fill continuous.
export const WAVE = { cols: 15, rows: 5, w: 52, h: 16 };
export const EDDY = { cols: 4, rows: 4, w: 38, h: 38 };
const sat = (v: number): number => Math.max(0, Math.min(1, v));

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
        const depth = Math.sqrt(1 - u * u);
        const crest = depth * (-tilt * u * 1.21 + surge * (u * u - 0.25) * 0.74
          + 0.12 * Math.sin(u * 7 + 2 * tilt) + 0.052 * Math.cos(u * 16 + 3 * surge) + 0.023 * Math.sin(u * 35));
        for (let y = 1; y < height - 1; y++) {
          const v = (y + 0.5) * 2 / height - 1;
          const p = ((row * height + y) * w + col * width + x) * 4;
          if (waves) {
            const d = v - crest;
            const lip = Math.exp(-Math.abs(d) * 15);
            const fold = d + depth * (0.18 + 0.15 * Math.sin(u * 12 + tilt));
            const sparkle = (0.5 + 0.5 * Math.sin(u * 23 - surge)) ** 6;
            const light = depth * (lip * (1.28 + 1.9 * sparkle) + 0.29 * Math.exp(-Math.abs(d) * 4)
              + 0.54 * Math.exp(-Math.abs(fold) * 18));
            const body = sat(d * 6 + 0.5);
            pixels[p] = red ? 17 + 48 * body + light * 350 : 4 + light * 149;
            pixels[p + 1] = red ? 4 + light * light * 100 : 12 + 27 * body + light * 256;
            pixels[p + 2] = red ? 9 + light * 112 : 16 + 33 * body + light * 345;
            pixels[p + 3] = 255 * sat(depth * 3) * sat(1.1 - 2.8 * (Math.abs(v) - Math.abs(crest)));
          } else {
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
  }
  return { w, h, pixels };
}
