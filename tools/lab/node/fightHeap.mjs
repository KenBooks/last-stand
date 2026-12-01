// `lab fight --weigh <part>`: what one part of a room keeps (its code loaded, its battleground built, its fight
// fought), read off two heap snapshots its worker writes, collected, either side of that part
// (node/fightRoom.worker.mjs). What the second holds that the first didn't is summed by kind (an object's constructor,
// a closure's function, strings, compiled code...), and each buffer's store by who holds it, a few holders up: a part's
// memory line says how much, this says what it is.
import { readFileSync } from 'node:fs';

const MB = 1e6;
/** the kinds listed, the largest first */
const KINDS_LISTED = 14;
/** the holders of buffers listed */
const HOLDERS_LISTED = 8;
/** how many holders up a buffer's chain is named */
const CHAIN_DEPTH = 6;
/** how many holders up what's made and kept is grouped by (`held`) */
const HELD_DEPTH = 2;
/** which of a kind's new nodes is its sample, whose way from the root is said */
const SAMPLE_AT = 100;

/** A heap snapshot read for walking: its nodes' and edges' fields by name, and each node's edges' start. */
export function readSnapshot(file) {
  const snapshot = JSON.parse(readFileSync(file, 'utf8'));
  const meta = snapshot.snapshot.meta;
  const field = (name) => meta.node_fields.indexOf(name);
  const edgeField = (name) => meta.edge_fields.indexOf(name);
  const heap = {
    nodes: snapshot.nodes,
    edges: snapshot.edges,
    strings: snapshot.strings,
    nodeWidth: meta.node_fields.length,
    edgeWidth: meta.edge_fields.length,
    at: {
      type: field('type'),
      name: field('name'),
      id: field('id'),
      size: field('self_size'),
      edges: field('edge_count'),
    },
    edgeAt: { type: edgeField('type'), name: edgeField('name_or_index'), to: edgeField('to_node') },
    nodeTypes: meta.node_types[0],
    edgeTypes: meta.edge_types[0],
  };
  heap.firstEdge = firstEdges(heap);
  return heap;
}

/** Where each node's edges start in the edge list (by node index). */
function firstEdges(heap) {
  const count = heap.nodes.length / heap.nodeWidth;
  const first = new Uint32Array(count + 1);
  for (let node = 0; node < count; node++) {
    first[node + 1] = first[node] + heap.nodes[node * heap.nodeWidth + heap.at.edges] * heap.edgeWidth;
  }
  return first;
}

/** A node's (by index) type, name, id and own size. */
function nodeOf(heap, node) {
  const base = node * heap.nodeWidth;
  return {
    type: heap.nodeTypes[heap.nodes[base + heap.at.type]],
    name: heap.strings[heap.nodes[base + heap.at.name]],
    id: heap.nodes[base + heap.at.id],
    size: heap.nodes[base + heap.at.size],
  };
}

/** A node's kind as summed: an object by its constructor, a closure by its function's name, the rest by type. */
export function kindOf({ type, name }) {
  if (type === 'object') return name;
  if (type === 'closure') return `(closure ${name || 'anonymous'})`;
  if (type === 'string' || type === 'concatenated string' || type === 'sliced string') return '(string)';
  return `(${type})`;
}

/** Every node id in `heap`. */
function idsOf(heap) {
  const ids = new Set();
  for (let node = 0; node < heap.nodes.length / heap.nodeWidth; node++) ids.add(nodeOf(heap, node).id);
  return ids;
}

/** For each node (by index), the nodes holding it and by which edge's name (weak edges left out). */
function holdersOf(heap) {
  const holders = new Map();
  for (let node = 0; node < heap.nodes.length / heap.nodeWidth; node++) {
    for (let edge = heap.firstEdge[node]; edge < heap.firstEdge[node + 1]; edge += heap.edgeWidth) {
      const type = heap.edgeTypes[heap.edges[edge + heap.edgeAt.type]];
      if (type === 'weak') continue;
      const to = heap.edges[edge + heap.edgeAt.to] / heap.nodeWidth;
      const raw = heap.edges[edge + heap.edgeAt.name];
      const label = type === 'element' || type === 'hidden' ? '[n]' : heap.strings[raw];
      if (!holders.has(to)) holders.set(to, []);
      holders.get(to).push({ node, label });
    }
  }
  return holders;
}

/** A buffer's (by index) store size: its `backing_store` edge's node. */
function storeOf(heap, node) {
  for (let edge = heap.firstEdge[node]; edge < heap.firstEdge[node + 1]; edge += heap.edgeWidth) {
    if (heap.strings[heap.edges[edge + heap.edgeAt.name]] !== 'backing_store') continue;
    return nodeOf(heap, heap.edges[edge + heap.edgeAt.to] / heap.nodeWidth).size;
  }
  return 0;
}

/** Who holds a node, `CHAIN_DEPTH` holders up, each as its kind and the field it holds the next by. */
function chainOf(heap, holders, node, depth = CHAIN_DEPTH) {
  const chain = [];
  const seen = new Set([node]);
  let at = node;
  for (let level = 0; level < depth; level++) {
    const next = (holders.get(at) ?? []).find((holder) => !seen.has(holder.node));
    if (!next) break;
    chain.push(`${kindOf(nodeOf(heap, next.node))}.${next.label}`);
    seen.add(next.node);
    at = next.node;
  }
  return chain.join(' < ');
}

/** The shortest way from the heap's root to every node, over strong edges (weak ones left out): each node's (by
 *  index) step in from the root's side, `{ from, label }`, as one breadth-first walk. */
function stepsFromRoot(heap) {
  const count = heap.nodes.length / heap.nodeWidth;
  const from = new Int32Array(count).fill(-1);
  const edgeOf = new Int32Array(count).fill(-1);
  const queue = new Int32Array(count);
  from[0] = 0;
  let head = 0;
  let tail = 1;
  while (head < tail) {
    const node = queue[head++];
    for (let edge = heap.firstEdge[node]; edge < heap.firstEdge[node + 1]; edge += heap.edgeWidth) {
      if (heap.edgeTypes[heap.edges[edge + heap.edgeAt.type]] === 'weak') continue;
      const to = heap.edges[edge + heap.edgeAt.to] / heap.nodeWidth;
      if (from[to] !== -1) continue;
      from[to] = node;
      edgeOf[to] = edge;
      queue[tail++] = to;
    }
  }
  return { from, edgeOf };
}

/** How `node` is reached from the heap's root, its last `depth` steps (`(kind).field < ...`, the nearest first). */
function pathOf(heap, steps, node, depth = CHAIN_DEPTH * 2) {
  const path = [];
  for (let at = node; at !== 0 && path.length < depth; at = steps.from[at]) {
    if (steps.from[at] === -1) return 'reached from no root (garbage)';
    const edge = steps.edgeOf[at];
    const type = heap.edgeTypes[heap.edges[edge + heap.edgeAt.type]];
    const raw = heap.edges[edge + heap.edgeAt.name];
    const label = type === 'element' || type === 'hidden' ? `[${raw}]` : heap.strings[raw];
    path.push(`${kindOf(nodeOf(heap, steps.from[at]))}.${label}`);
  }
  return path.join(' < ');
}

/** What `after` holds that `before` didn't: `{ kinds, holders }`, each a map to `{ bytes, count }`, the holders' of
 *  buffers' stores; each kind's sum names who holds its first one (`held`, `CHAIN_DEPTH` holders up: what a leak
 *  keeps is named by what keeps it, `lab memory --snapshots`). */
export function weighNew(before, after) {
  const old = idsOf(before);
  const holders = holdersOf(after);
  const kinds = new Map();
  const buffers = new Map();
  const held = new Map();
  const add = (map, key, bytes) => {
    const sum = map.get(key) ?? { bytes: 0, count: 0 };
    sum.bytes += bytes;
    sum.count++;
    map.set(key, sum);
    return sum;
  };
  for (let node = 0; node < after.nodes.length / after.nodeWidth; node++) {
    const made = nodeOf(after, node);
    if (old.has(made.id)) continue;
    const kind = kindOf(made);
    const sum = add(kinds, kind, made.size);
    // (a sample from well into the kind's new ones: the first are often the run's own, still in use)
    if (sum.count === 1 || sum.count === SAMPLE_AT) sum.node = node;
    add(held, `${kind} < ${chainOf(after, holders, node, HELD_DEPTH)}`, made.size);
    if (made.type !== 'object' || made.name !== 'ArrayBuffer') continue;
    add(buffers, chainOf(after, holders, node), storeOf(after, node));
  }
  const steps = stepsFromRoot(after);
  for (const [kind, sum] of largestOf(kinds, KINDS_LISTED)) {
    if (kind !== STORES) sum.held = pathOf(after, steps, sum.node);
  }
  return { kinds, holders: buffers, held };
}

/** The `count` largest entries of `map`'s sums, the largest first. */
function largestOf(map, count) {
  return [...map].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, count);
}

/** The largest of `map`'s sums, each as `name bytes (count)`. */
function largest(map, count) {
  return largestOf(map, count).map(([name, sum]) => {
    const held = sum.held ? `, a sample reached by ${sum.held}` : '';
    return `${name} ${(sum.bytes / MB).toFixed(2)} (${sum.count}${held})`;
  });
}

/** the kind a buffer's store is in a snapshot: the buffers' lines weigh it, not the heap's */
const STORES = '(native)';

/** The part's lines: its new heap by kind (the buffers' stores apart), and its buffers by holder. */
export function weighLines(part, weighed) {
  const total = (map) => [...map.values()].reduce((sum, { bytes }) => sum + bytes, 0) / MB;
  const kinds = new Map([...weighed.kinds].filter(([kind]) => kind !== STORES));
  return [
    `${part}: ${total(kinds).toFixed(1)} MB of heap made and kept, by kind (MB, count):`,
    ...largest(kinds, KINDS_LISTED).map((line) => `  ${line}`),
    `${part}: ${total(weighed.holders).toFixed(1)} MB of buffers' stores, by who holds them (MB, count):`,
    ...largest(weighed.holders, HOLDERS_LISTED).map((line) => `  ${line}`),
    `${part}: the heap made and kept by kind and its holders ${HELD_DEPTH} up (MB, count):`,
    ...largest(weighed.held, KINDS_LISTED).map((line) => `  ${line}`),
  ];
}
