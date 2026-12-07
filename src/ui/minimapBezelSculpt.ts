// The minimap's bezel sculpted as the bottom bar's metalwork is (`barSculpt.ts`, `sculpt/`), so the two read as one
// set (from the owner: "map bezel needs lots work, to match our skills bar"): the orb's twin-bead gold moulding round
// the map, a bead hugging the map inside it, dark iron between, and a jewelled stud at each quarter, as the orbs have
// four. The orb's leaves and a lozenge at its foot were taken off (from the owner: "can remove the decoration at the
// bottom, it doesnt fit there"). Forms alone, in px of the HUD from the box's corner; no DOM, so a worker makes it
// (`minimapBezel.worker.ts`) and Node can too.
import { METAL, dome } from './barSculpt.ts';
import { GOLD, IRON, JEWEL, lit, shrunk, type Look } from './sculpt/light.ts';
import { relief, ring, round, stamp, twinBead, type Relief } from './sculpt/relief.ts';

/** The bezel's measures (px of the HUD): the map's disk and the bezel's band inside its edge; the piece's box, a
 *  little larger than the disk for the light's soft edge; the bead and the moulding. */
export const BEZEL_FORM = {
  disk: 212,
  band: 12,
  box: 216,
  bead: { radius: 95.8, half: 1.9, thick: 2.4 },
  moulding: { radius: 101.2, half: 4.4, thick: 4.4 },
} as const;

/** samples a pixel of the picture, each way */
const FINE = 2;
const RAD = Math.PI / 180;

const LOOKS: Readonly<Record<number, Look>> = { [METAL.gold]: GOLD, [METAL.iron]: IRON, [METAL.jewel]: JEWEL };

/** A point `radius` from the middle (`c`, `c`) at `degrees` (0 right, 90 down). */
function polar(c: number, radius: number, degrees: number): [number, number] {
  return [c + Math.cos(degrees * RAD) * radius, c + Math.sin(degrees * RAD) * radius];
}

/** The dark iron the gold is set in: a band from the map's edge to the disk's. */
function iron(into: Relief, c: number): void {
  const inner = BEZEL_FORM.disk / 2 - BEZEL_FORM.band - 0.5;
  const outer = BEZEL_FORM.disk / 2 - 0.6;
  const box = { x0: c - outer - 1, y0: c - outer - 1, x1: c + outer + 1, y1: c + outer + 1 };
  stamp(into, box, METAL.iron, (x, y, hit) => {
    const off = Math.hypot(x - c, y - c);
    hit.d = Math.max(inner - off, off - outer);
    hit.z = 0.6;
  });
}

/** A stud on the moulding at `degrees`: a gold boss with a jewel's bead on it. */
function stud(into: Relief, c: number, degrees: number): void {
  const [x, y] = polar(c, BEZEL_FORM.moulding.radius, degrees);
  dome(into, METAL.gold, x, y, 3.6, 5.2, 2.4);
  dome(into, METAL.jewel, x, y, 1.9, 7, 1.7);
}

/** The bezel's forms in a box `w` by `h` px of the HUD at `k` samples a px, its middle the box's. */
export function sculptBezel(w: number, h: number, k: number): Relief {
  const into = relief(w, h, k);
  const c = BEZEL_FORM.box / 2;
  const { bead, moulding } = BEZEL_FORM;
  iron(into, c);
  ring(into, METAL.gold, c, c, bead.radius, bead.half, round, 1.4, bead.thick);
  ring(into, METAL.gold, c, c, moulding.radius, moulding.half, twinBead(0.42), 1.2, moulding.thick);
  for (const degrees of [270, 0, 90, 180]) stud(into, c, degrees);
  return into;
}

/** The bezel lit at `ratio` pixels a px of the HUD: its pixels (red, green, blue, alpha; not multiplied), `w`
 *  by `h`. */
export function bezelPicture(ratio: number): { w: number; h: number; pixels: Uint8ClampedArray } {
  const w = Math.ceil(BEZEL_FORM.box * ratio);
  const k = ratio * FINE;
  const sculpted = sculptBezel((w * FINE - 0.5) / k, (w * FINE - 0.5) / k, k);
  return { w, h: w, pixels: shrunk(lit(sculpted, LOOKS), sculpted.w, sculpted.h, FINE) };
}
