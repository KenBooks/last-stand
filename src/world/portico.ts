import { floats, mergeGeometries, Vec2, type Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { PORTICO, STEP_RISE } from '../data/village';
import { boxWithUV } from './props';

/** A turned foot and neck. The flutes die into the round fillets at either end. */
export function porticoShaft(height: number): Geometry {
  const r = PORTICO.radius, top = r * 0.88;
  const profile = [
    [0.44, 0], [0.44, 0.06], [0.415, 0.08], [0.43, 0.115], [0.42, 0.15],
    [r, 0.19], [r, 0.22], [r + 0.017, 0.24], [r + 0.017, 0.27], [r, 0.28],
    [r, 0.34], [top, height - 0.36], [top, height - 0.3],
    [top + 0.024, height - 0.28], [top + 0.024, height - 0.235], [top, height - 0.22],
    [top, height - 0.17], [0.4, height - 0.095], [0.42, height - 0.06], [0.42, height],
  ];
  const g = shapes.lathe(profile.map(([radius, y]) => new Vec2(radius, y)), 16 * 6);
  const { position, uv } = g.attributes;
  const shade = floats(position.count * 3, 3);
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), y = position.getY(i);
    const groove = y > 0.32 && y < height - 0.34 ? 0.08 * Math.abs(Math.sin(u * 16 * Math.PI)) : 0;
    position.setXYZ(i, position.getX(i) * (1 - groove), y, position.getZ(i) * (1 - groove));
    // The wall closes off the back of the porch and the lintel shelters its top.
    // Preserve the front ridges for the real lights to pick out.
    const sky = 0.72 + Math.cos(u * Math.PI * 2) * 0.24;
    const cover = 1 - 0.34 * (y / height) ** 2;
    const ao = sky * cover * (1 - groove * 4.7);
    shade.setXYZ(i, ao, ao, ao);
    uv.setXY(i, u, y / height);
  }
  g.setAttribute('color', shade);
  g.computeVertexNormals();
  return g;
}

/** A worn nose above a recessed riser. Stay within each existing step's run and rise. */
export function terraceStep(w: number, run: number, step: number): Geometry {
  const lip = 0.042, back = 0.028;
  const riser = boxWithUV(w, STEP_RISE - lip, run - back)
    .translate(0, (STEP_RISE - lip) / 2, -back / 2);
  const tread = boxWithUV(w, lip, run).translate(0, STEP_RISE - lip / 2, 0);
  for (const piece of [riser, tread]) {
    const { uv, normal, position } = piece.attributes;
    const shade = floats(uv.count * 3, 3);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) + step * 0.377, uv.getY(i) + step * 0.173);
      // Dark just under the projecting lip, with a lighter rim facing out.
      const high = position.getY(i) > (piece === riser ? (STEP_RISE - lip) / 2 : STEP_RISE - lip / 2);
      const tone = piece === riser ? (high ? 0.34 : 0.62)
        : normal.getY(i) > 0.9 ? 0.91 : high ? 1 : 0.67;
      shade.setXYZ(i, tone, tone, tone);
    }
    piece.setAttribute('color', shade);
  }
  return mergeGeometries([riser, tread]);
}
