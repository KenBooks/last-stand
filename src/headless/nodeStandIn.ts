// three's node language (TSL) and its node materials as the fight's server has them: nothing is drawn, so nothing is
// compiled, and a look's graph is never read. Loading three's WebGPU build and its node language for it cost every room
// 0.7 MB of code. A builder still makes its looks as the page does: each node it makes is a stand-in that takes any
// call, chain or field (`uniform(0).setGroup(renderGroup)`, `Fn(...)()`, `vec3(...).mul(...)`), a uniform keeps the
// value it was made with and any it's given, and a node material is three's plain one of its kind.
import { LineMaterial, LitMaterial, PointsMaterial, SpriteMaterial, UnlitMaterial } from '../engine/api/index.ts';

/** a stand-in's own fields, what was set on it or read of it */
type Fields = Record<PropertyKey, unknown>;

/** what a stand-in answers that it must not make up: no promise, no iterator, a number where one is asked for */
const NOT_MADE: Record<PropertyKey, unknown> = {
  then: undefined,
  [Symbol.iterator]: undefined,
  [Symbol.toPrimitive]: () => 0,
  toJSON: () => null,
};

/** A node stand-in: called, or a field read that was never set, it makes another, held by nothing (so a look's graph is
 *  garbage as it's made, its material holding the last node alone: kept, the graphs cost a forest 2 MB of heap); what
 *  was set on it is kept (a uniform's `value`). */
export function standIn(fields: Fields = {}): unknown {
  const node = function standInNode() {} as unknown as Fields;
  return new Proxy(node, {
    apply: () => standIn(),
    construct: () => standIn() as object,
    get(_, key) {
      if (key in fields) return fields[key];
      if (key in NOT_MADE) return NOT_MADE[key];
      return standIn();
    },
    set(_, key, value) {
      fields[key] = value;
      return true;
    },
    has: (_, key) => key in fields,
  });
}

/** a uniform's stand-in: its value the one it was made with */
const uniform = (value?: unknown) => standIn({ value });

/** the node language: each of its names a stand-in, called as a function (`vec3(...)`) or taken as a node
 *  (`cameraProjectionMatrix.mul(...)`), `uniform` keeping its value */
export const nodeLanguage = new Proxy({ uniform } as Fields, {
  get: (made, key) => made[key] ?? (made[key] = standIn()),
});

/** the node materials the builders make, each three's plain material of its kind */
const MATERIALS: Fields = {
  MeshBasicNodeMaterial: UnlitMaterial,
  MeshStandardNodeMaterial: LitMaterial,
  MeshPhysicalNodeMaterial: LitMaterial,
  PointsNodeMaterial: PointsMaterial,
  SpriteNodeMaterial: SpriteMaterial,
  LineBasicNodeMaterial: LineMaterial,
};

/** three's WebGPU build as the builders read it: its node materials, and a clear error for anything else */
export const nodeMaterials = new Proxy(MATERIALS, {
  get(made, key) {
    if (key in made || typeof key === 'symbol') return made[key];
    throw new Error(`the fight's server has no three/webgpu ${String(key)} (src/headless/nodeStandIn.ts)`);
  },
});
