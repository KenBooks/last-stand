// The widths a sheet's rules read off panels laid out (`Panel.width`), each kept with the nodes that read it: a read
// makes the node reading it lively (followed again next frame) only when the width isn't the one read last, and a
// width that moves after it's read sends the nodes that read it to be followed again. Counted as a layout read each
// time, the guide's hero page's every legend, tray and cell (its rules ask the page's width) stayed lively for good,
// and each frame of its making followed again all it had made so far: 52 follows a frame to 433 by its end, 20 to
// 30 ms. Told to follow whole instead, its tree did so each frame a new legend was first laid out.
import { countLayoutRead, onFrame } from './kitCounts';
import { holdLayout, uiRect } from '../../engine/ui';

/** What's told a width it read moved: the node that read it (none: read outside a node, the whole tree). */
export type Again = (node: object | null) => void;

/** A width read: the panel's id, the width last read, who read it (each tree's nodes). */
interface Read {
  id: number;
  width: number | null;
  readers: Map<Again, Set<object | null>>;
}

const reads = new Map<object, Read>();
/** the tree following now, and the node it's following */
let tree: Again | null = null;
let node: object | null = null;

/** `follow` run as the tree `again` (told which of its nodes read a width that moved). */
export function readingAs<T>(again: Again, follow: () => T): T {
  const was = tree;
  tree = again;
  try {
    return follow();
  } finally {
    tree = was;
  }
}

/** The node followed from now on (what reads a width reads it for this node); the one followed before returned. */
export function readingFor(next: object | null): object | null {
  const was = node;
  node = next;
  return was;
}

/** Panel `id`'s (`panel`) width read as `width`: a layout read where it isn't the width read last. */
export function readWidth(panel: object, id: number, width: number | null): void {
  let read = reads.get(panel);
  if (!read) {
    read = { id, width, readers: new Map() };
    reads.set(panel, read);
    countLayoutRead();
  } else if (read.width !== width || read.id !== id) {
    read.width = width;
    read.id = id;
    countLayoutRead();
  }
  if (!tree) return;
  let nodes = read.readers.get(tree);
  if (!nodes) read.readers.set(tree, (nodes = new Set()));
  nodes.add(node);
}

/** A panel taken away: its reads forgotten (its id may be another panel's next). */
export function forgetWidth(panel: object): void {
  reads.delete(panel);
}

/** Each frame, ahead of the trees: a width read that moved tells each tree which of its nodes read it. A width first
 *  laid out isn't a move: what read it unlaid follows again by itself (`readUnlaid`). */
function widthsMoved(): void {
  if (reads.size) holdLayout(movedSince);
}

function movedSince(): void {
  for (const read of reads.values()) {
    const width = uiRect(read.id)?.w ?? null;
    if (width === read.width) continue;
    const laidBefore = !!read.width;
    read.width = width;
    if (!laidBefore) continue;
    for (const [again, nodes] of read.readers) for (const reader of nodes) again(reader);
    read.readers.clear();
  }
}

onFrame(widthsMoved);
