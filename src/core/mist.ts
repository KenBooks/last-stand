// Limited Vision. A periodic profile shared by the sight rays, mist geometry, foes and minimap.
// Broad gaps between banks, smaller curls along their edges. One turn wraps without a seam.
const TAU = 2 * Math.PI;
const SAMPLES = 512;
const edge = Float32Array.from({ length: SAMPLES }, (_, i) => {
  const a = TAU * i / SAMPLES;
  return 1 + 0.106 * Math.sin(3 * a + 1.1) + 0.082 * Math.sin(5 * a - 1.5)
    + 0.048 * Math.sin(9 * a + 2.4) + 0.035 * Math.sin(14 * a)
    + 0.024 * Math.sin(23 * a + 0.74) + 0.014 * Math.sin(37 * a - 0.2);
});

/** Local radius relative to the nominal six metres, at an angle in the horizontal plane. */
export function mistEdge(angle: number): number {
  const at = angle * (SAMPLES / TAU), base = Math.floor(at);
  const from = edge[base & (SAMPLES - 1)], to = edge[(base + 1) & (SAMPLES - 1)];
  return from + (at - base) * (to - from);
}

let turn = 0;

/** The wind turns the banks slowly round the clearing, even while the hero stands still. */
export function driftMist(time: number): void { turn = 0.034 * time + 0.045 * Math.sin(time * 0.67); }
export const mistTurn = (): number => turn;

/** Radius along the world direction (dx, dz). A positive rotation about Y turns +X towards -Z. */
export const mistReach = (radius: number, dx: number, dz: number): number =>
  radius * mistEdge(Math.atan2(dz, dx) + turn);
