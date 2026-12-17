// What the crypt shares with the houses' rooms, apart from world/crypt.ts (its battleground: its looks on the engine,
// its props that break, its fires): its environment's colours, which the rooms are lit by, and its banners' cloth. A
// room's builder loads this, and a worker may build a room (#1506): it names nothing of the page.
import { type Geometry, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { EnvColours } from './propKit';

/** the crypt's environment's colours */
export const CRYPT_ENV: EnvColours = { sky: [0.3, 0.36, 0.56], panel: [1.0, 1.05, 1.3] };

/** how long a banner's cloth is drawn (m: its longest tails' end) */
const BANNER_CLOTH = 2.65;

/** A tattered hanging banner, 1m wide, top edge at y = 0, facing -Z. */
export function bannerGeo(rng: () => number): Geometry {
  const s = new Outline(), len = 1.9 + rng() * 0.5;
  s.moveTo(-0.45, 0); s.lineTo(0.45, 0); s.lineTo(0.45, -len + 0.25);
  // ragged tails, each tip below the notches either side of it (a tip drawn above them crossed the outline over
  // itself, and its triangles, turned over, showed black: "black jagged spikes" under every banner)
  for (let i = 1; i <= 6; i++) { const x = 0.45 - (i * 0.9) / 6; s.lineTo(x + 0.075, -len - rng() * 0.25 + (i % 2) * 0.12); s.lineTo(x, -len + 0.15 + rng() * 0.1); }
  s.lineTo(-0.45, 0);
  const g = shapes.flat(s, 1);
  // hang slightly away from the wall towards the bottom; its cloth across it and down from its top (`bannerCloth`)
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + 0.45) / 0.9, 1 + pos.getY(i) / BANNER_CLOTH);
    pos.setZ(i, -pos.getY(i) * 0.06);
  }
  g.computeVertexNormals();
  return g.rotateY(Math.PI);
}
