// What makes a screen drawn as a style sheet follow its page element again (#973). Followed every frame, the pause
// menu's 1,400 nodes cost 3 to 6 ms of the main thread on this PC standing still (`lab ui --cost`), a phone's frame
// several times over. A tree now follows only when something it reads may have changed:
// - a mutation inside its element (a class, an attribute, its words, its children), or of any screen's own element
//   or what holds one (`body.touch`, a screen shown or hidden that another's rule reads);
// - the window's size, the UI's scales, the ratio or the class's accent;
// - the focus, a field's input or change, a picture loaded, the pointer's hover over it (`hovers`);
// - and the frame after one that sent the engine anything, until one sends nothing: a rule reading a box laid out
//   (the keyboard's column, the report's picture under its field) settles, an easing or a pulse runs to its end.
// A box ticked and a slider follow their inputs each frame apart from this (`SheetTree`), as code sets `checked`
// and `value` without an event.
import { uiScales } from '../scale';
import { accent } from '../diagFrame';
import { kitFrame } from './panel';
import { countLayoutRead } from './kitCounts';

export type ChangeKind = 'class' | 'attr' | 'children';

/** A tree that can be told to follow again: its page element, and how it's told to follow it whole (`again`) or on
 *  where it isn't settled (`on`). */
export interface Followed {
  element: Element;
  again: () => void;
  on: () => void;
  /** told what inside it changed (a mutation's target, and whether class-only, other attr, or children/text changed) */
  changed?: (target: Node, kind: ChangeKind) => void;
}

const followed = new Set<Followed>();
/** Fast lookup from a tree's root element to its `Followed` entry (O(depth) parent walk in `concerned`). */
const treeByEl = new Map<Element, Followed>();
let observer: MutationObserver | null = null;
/** the frame the mutations were last taken in */
let takenAt = -1;
/** the window, the scales and the accent as the last frame read them, and whether they changed this frame */
let lastEnvironment = '';
let readAt = -1;
let changedNow = false;

/** whether a rule read a box not yet laid out, in the tree being followed now */
let unsettled = false;

/** A rule read a box not laid out yet (made this frame): the tree it's in follows again next frame, sent anything or
 *  not. The engine lays a new panel out as it draws, so its width is there a frame after it's made; read as none
 *  on a page's first opening, the guide's tiles' widths made from it sent nothing new, and the tree at rest kept
 *  them 0 px wide. */
export function readUnlaid(): void {
  countLayoutRead();
  unsettled = true;
}

/** A rule's look runs on the clock (a held button's fill): the tree it's in follows again next frame, whether this
 *  frame sent anything or not. A fill painted in steps sends nothing on the frames between two of them, and the tree
 *  at rest after the first such frame left Abandon run's fill where its hold began (from play: "hold to Abandon run
 *  button does not animate when held"). */
export function runsOnTheClock(): void {
  countLayoutRead();
  unsettled = true;
}

/** Whether a rule read a box not laid out, or runs on the clock, since this was last asked (`readUnlaid`). */
export function takeUnlaid(): boolean {
  const was = unsettled;
  unsettled = false;
  return was;
}

/** Every tree told to follow again. */
export function followAll(): void {
  for (const tree of followed) tree.again();
}

/** Every tree told to follow on where it isn't settled: what waited for a picture or a font is followed again (it
 *  was lively as it waited), the rest passed by. Followed whole as each of the guide's pictures loaded, every screen's
 *  sheet, 29 of them, was followed whole every few frames while its page was made. */
export function followOnAll(): void {
  for (const tree of followed) tree.on();
}

/** Whether a mutation of a screen's root element can affect other screens' rules: modals and `#saves` are read by
 *  `#pause`, `#readying` and `#befriend-ask`; `#tooltip` moving or hiding concerns no other screen. */
function readByOthers(target: Element): boolean {
  return target.classList.contains('modal') || target.id === 'saves';
}

/** The trees a mutation of `target` concerns: every tree inside `target` (or every tree when `target` is read by
 *  others), else the tree `target` is inside. */
function concerned(target: Node, kind: ChangeKind = 'children'): void {
  if (target instanceof Element && readByOthers(target)) {
    followAll();
    return;
  }
  // (fast O(depth) parent walk for mutations inside a registered tree: avoids O(trees) `.contains()` scans per cell)
  const el = target instanceof Element ? target : target.parentElement;
  if (el && el !== document.documentElement && el !== document.body) {
    let found: Followed | undefined;
    for (let at: Element | null = el; at; at = at.parentElement) {
      const tree = treeByEl.get(at);
      if (tree) {
        if (at === target) {
          tree.again();
          found = tree;
        } else if (!found) {
          if (tree.changed) tree.changed(target, kind);
          else tree.again();
          found = tree;
        } else {
          // (nested tree inside an outer tree: notify outer too)
          if (tree.changed) tree.changed(target, kind);
          else tree.again();
        }
      }
    }
    if (found) return;
  }
  let matched = false;
  for (const tree of followed) {
    if (target === tree.element || target.contains(tree.element)) {
      tree.again();
      matched = true;
    }
  }
  if (matched) return;
  for (const tree of followed) {
    if (!tree.element.contains(target)) continue;
    if (tree.changed) tree.changed(target, kind);
    else tree.again();
  }
}

const KIND_RANK: Record<ChangeKind, number> = { class: 0, attr: 1, children: 2 };
const recordKind = (record: MutationRecord): ChangeKind =>
  (record.type !== 'attributes' ? 'children' : record.attributeName === 'class' ? 'class' : 'attr');

/** Deduplicate `records` by target before dispatching to `concerned()`: multiple attribute/child writes to the same
 *  element in one render (e.g. 6 attribute updates on `.eslot`) only need to mark its tree dirty once, keeping the
 *  strongest change kind (`children` > `attr` > `class`). */
function notifyRecords(records: MutationRecord[]): void {
  if (records.length <= 1) {
    for (const record of records) concerned(record.target, recordKind(record));
    return;
  }
  const seen = new Map<Node, ChangeKind>();
  for (const record of records) {
    const next = recordKind(record);
    const prev = seen.get(record.target);
    if (prev && KIND_RANK[prev] >= KIND_RANK[next]) continue;
    seen.set(record.target, next);
  }
  for (const [target, kind] of seen) concerned(target, kind);
}

/** The page watched for what makes a tree follow again, once the first tree is made. */
function watch(): void {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver(notifyRecords);
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true,
    characterData: true });
  for (const type of ['focusin', 'focusout', 'input', 'change', 'load', 'toggle']) {
    window.addEventListener(type, (event) => {
      if (event.target instanceof Node) concerned(event.target);
      else followAll();
    }, { capture: true, passive: true });
  }
  addEventListener('resize', followAll);
}

/** `tree` followed again as what it reads changes, until `forget`. */
export function watchTree(tree: Followed): () => void {
  watch();
  followed.add(tree);
  treeByEl.set(tree.element, tree);
  return () => {
    followed.delete(tree);
    if (treeByEl.get(tree.element) === tree) treeByEl.delete(tree.element);
  };
}

/** The mutations made since they were last told, told now, once a frame: their records come in a microtask, and a
 *  frame run before one (the lab's frames, stepped without yielding) left a card opened in it untold, never drawn. */
export function takeMutations(): void {
  if (!observer || takenAt === kitFrame()) return;
  takenAt = kitFrame();
  notifyRecords(observer.takeRecords());
}

/** Whether the window, the scales or the accent changed since the frame before (every tree follows again then). */
export function environmentChanged(): boolean {
  if (readAt === kitFrame()) return changedNow;
  readAt = kitFrame();
  const now = `${innerWidth}x${innerHeight} ${devicePixelRatio} ${uiScales.ui} ${uiScales.hud} ${uiScales.touch} `
    + accent();
  changedNow = now !== lastEnvironment;
  lastEnvironment = now;
  return changedNow;
}
