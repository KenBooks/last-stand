// The materials the scene shows, by the meshes whose whole chain is shown, and those first shown in a frame: what
// asked for a pipeline first in play (`perf`'s late pipelines). The warm-up hands the engine what the scene shows as
// the lobby comes (`sceneAhead` in src/game/warmup.ts); a mesh hidden then, or added after, meets the engine at its
// first draw, and its pipelines are compiled in play. A late pipeline's description names its shaders, targets and
// culling alone, never what it's for, and guessing its owner from those cost two runs that measured nothing.

import type { Material, Mesh, Node } from './sceneApi.ts';

/** Each material the scene shows, with the first mesh found drawing it. */
export type ShownMaterials = Map<Material, Mesh>;

/** The materials under `root` on meshes shown, `root` and every node above each shown too. */
export function shownMaterials(root: Node): ShownMaterials {
  const shown: ShownMaterials = new Map();
  const stack: Node[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (!node.visible) continue;
    stack.push(...node.children);
    const mesh = node as Mesh;
    if (!mesh.isMesh) continue;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (material && !shown.has(material)) shown.set(material, mesh);
    }
  }
  return shown;
}

/** the sides a material is drawn from, by `material.side` (src/engine/api/material/constants.ts) */
const SIDES = ['front', 'back', 'both'];

/**
 * The materials `after` shows that `before` didn't, each in words: its kind, its side, and its mesh's path; and for
 * each node under the scene they're on, once, where it stands and what added it (`watchAdds`).
 */
export function firstShown(before: ShownMaterials, after: ShownMaterials): string[] {
  const words: string[] = [];
  const tops = new Set<Node>();
  for (const [material, mesh] of after) {
    if (before.has(material)) continue;
    const side = SIDES[material.side] ?? String(material.side);
    words.push(`${material.type} (${side} side${material.transparent ? ', see-through' : ''}) on ${pathOf(mesh)}`);
    tops.add(topOf(mesh));
  }
  for (const top of tops) words.push(topWords(top));
  return words;
}

/** The node under the scene that `node` is in (itself if it's one). */
function topOf(node: Node): Node {
  let top = node;
  while (top.parent?.parent) top = top.parent;
  return top;
}

/** what added each node to the scene while `watchAdds` watched, by its call's stack */
const addedBy = new WeakMap<Node, string>();

/** the most frames of an add's stack said: the game's callers, the scene's own `add` left out */
const STACK_MOST = 6;

/** `scene.add` watched until the returned function is called: each node added with what added it, for `firstShown`. */
export function watchAdds(scene: Node): () => void {
  const add = scene.add;
  scene.add = function watched(this: Node, ...nodes: Node[]) {
    const lines = (new Error().stack ?? '').split('\n');
    const stack = lines.slice(2, 2 + STACK_MOST).map((line) => line.trim());
    for (const node of nodes) addedBy.set(node, stack.join(' < '));
    return add.apply(this, nodes);
  } as typeof scene.add;
  return () => { scene.add = add; };
}

/** A node under the scene in words: its name, where it stands, and what added it if `watchAdds` saw. */
function topWords(top: Node): string {
  const at = top.position;
  const place = `at ${at.x.toFixed(1)},${at.y.toFixed(1)},${at.z.toFixed(1)}`;
  const by = addedBy.get(top);
  return `  ${top.name || '(unnamed)'} ${place}, added ${by ? `by ${by}` : 'before the watch'}`;
}

/** the most names up a mesh's path said */
const PATH_MOST = 5;

/** A mesh's names from the nearest named ancestors down to it: `village > chest > chest-lid > (mesh)`. */
function pathOf(mesh: Node): string {
  const names: string[] = [];
  for (let node: Node | null = mesh; node && names.length < PATH_MOST; node = node.parent) {
    if (node.name) names.unshift(node.name);
  }
  return names.length ? names.join(' > ') : '(unnamed)';
}
