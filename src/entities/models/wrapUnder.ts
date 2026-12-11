// The forearm under a fighter's wrap (`fighterWrap` in shapes.ts): a tube of bare skin from inside the hand up under
// the sleeve's cuff, a little inside the strip, bent as the strip is. The wrap was the arm there, its turns a strip
// round nothing: where the hand's hold bent the wrist (the village's map held by its edge, through his eyes) the turns
// drew apart and the world showed through between them (from play: "in case of warrior, its seeing through sleeve...
// biggest issue"). Under them now is his arm.
import { Attribute, Geometry } from '../../engine/api/index.ts';
import type { Vec3 } from '../../engine/api/index.ts';
import { forearmAt, wristOf, type ArmBuild } from './build';

/** where the tube runs (m up the forearm from the wrist: from inside the hand to under the sleeve's cuff), how far
 *  inside the forearm's section it lies (a share of it: the wrap lies 1.5 mm over the section, and over the wrist it's
 *  drawn in onto the hand's own skin), and its rings and sides */
const UNDER = { from: -0.015, to: 0.075, inside: 0.88, rings: 18, sides: 16 };

/**
 * The tube's geometry in the elbow's frame (the wrap's), each point's `skinK` the wrap's own weight at its height
 * (`weightAt`), so it bends and rolls along the wrap's own joints. `wrist` is the wrist's place in that frame and
 * `towardThumb` the wrap's side (its x mirrored for the other hand); `length` the forearm's, wrist to elbow.
 */
export function wrapUnder(arm: ArmBuild, wrist: Vec3, length: number, towardThumb: number,
  weightAt: (y: number) => number): Geometry {
  const section = wristOf(arm.hand, arm.k);
  const positions: number[] = [];
  const uvs: number[] = [];
  const weights: number[] = [];
  for (let ring = 0; ring <= UNDER.rings; ring++) {
    const y = UNDER.from + (UNDER.to - UNDER.from) * ring / UNDER.rings;
    const [across, through] = forearmAt(arm.forearm, section, length, Math.max(0, y));
    for (let side = 0; side <= UNDER.sides; side++) {
      const angle = 2 * Math.PI * side / UNDER.sides;
      positions.push(
        towardThumb * Math.sin(angle) * across * UNDER.inside + wrist.x,
        y + wrist.y,
        Math.cos(angle) * through * UNDER.inside + wrist.z,
      );
      uvs.push(side / UNDER.sides, ring / UNDER.rings);
      weights.push(weightAt(y));
    }
  }
  const indices: number[] = [];
  const row = UNDER.sides + 1;
  for (let ring = 0; ring < UNDER.rings; ring++) {
    for (let side = 0; side < UNDER.sides; side++) {
      const here = ring * row + side;
      const round = here + 1;
      const up = here + row;
      const both = up + 1;
      // (round the tube and up it: a face's normal is out, `round` x `up`, unless x is mirrored)
      if (towardThumb > 0) indices.push(here, round, up, round, both, up);
      else indices.push(here, up, round, round, up, both);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  geometry.setAttribute('skinK', new Attribute(new Float32Array(weights), 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
