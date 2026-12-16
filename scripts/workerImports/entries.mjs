// What the worker-imports gate holds each entry to (#1506). Every worker is held by its path: a `*.worker.ts` the
// list doesn't name fails on any module of the page it reaches, so a worker added tomorrow is held without anyone
// listing it. The houses' room builders all reach the page today and are reported, never failed, each turned to
// "held" in the PR that untangles it (the tavern first), until a worker builds every room. The list names an entry
// to allow it some of the page's modules (each with why), or to let a worker off with the crossing that keeps it so.

/**
 * @typedef {object} Policy
 * @property {boolean} held its findings fail the gate (false: they're the PR checks' warnings alone)
 * @property {Record<string, string>} allowed the page's modules it may reach, by path under `src`, each with why
 */

/** Each entry's policy, by its path from the repository's root. */
// (in alphabetical order, held by its test: check:sorted reads one-line entries alone)
export const ENTRIES = {
  // Not held: the hands' sculpt is `hands.ts`, which makes the hands' materials as well as their shapes, and loads
  // `core/materials.ts` (the page's `document`, and its cookies), `core/textures.ts` (`document`'s canvases) and
  // `core/tuning.ts` (`window`'s dev hooks). Held once the sculpt is a module of its own that loads none of them.
  'src/entities/models/hands.worker.ts': { held: false, allowed: {} },
  // Not held: the head's sculpt is `head.ts`, which draws its face maps on `document`'s canvases and loads
  // `core/materials.ts`, `core/textures.ts` (`document`), and `armor.ts`, which loads `engine/rustCalls.ts` (the
  // engine's bridge) and `core/tuning.ts` (`window`). Held once the sculpt is a module of its own that loads none.
  'src/entities/models/head.worker.ts': { held: false, allowed: {} },
  'src/ui/barSculpt.worker.ts': {
    held: true,
    allowed: {
      'ui/barPieces.ts': 'the bar\'s pieces as numbers, which its sculpt reads: no global of the page',
      'ui/barSculpt.ts': 'the bar\'s sculpt, run in this worker: no global of the page',
      'ui/fernFrame.ts': 'the fern frame\'s shape, sculpted here: no global of the page',
      'ui/sculpt/glass.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/light.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/relief.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/sweep.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/slotSculpt.ts': 'a slot\'s sculpt, run in this worker: no global of the page',
    },
  },
  'src/ui/guide/portraitMatte.worker.ts': {
    held: true,
    allowed: { 'ui/guide/portraitMatte.ts': 'the matte\'s maths, run in this worker: no global of the page' },
  },
  'src/ui/minimapBezel.worker.ts': {
    held: true,
    allowed: {
      'ui/barSculpt.ts': 'the bar\'s sculpt, run in this worker: no global of the page',
      'ui/minimapBezelSculpt.ts': 'the bezel\'s sculpt, run in this worker: no global of the page',
      'ui/sculpt/light.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/relief.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/sweep.ts': 'the sculpts\' kit, pure maths: no global of the page',
    },
  },
  // Not held: the furniture's builders are `joinery.ts`, which loads `furniture.ts` (`engine/pipelinesAside.ts`, the
  // engine's bridge), `pavilionSound.ts` (`events.ts`, `state.ts`, `core/audio.ts`) and `rooms.ts`, whose `crypt.ts`
  // reaches the renderer: the rooms' own tangle (#1506). It runs as none of them touches a page global as it loads
  // (`lab ui --states furnitureFromWorker` holds all 69 designs to the page's build). Held with the rooms' builders.
  'src/world/furnitureBuild.worker.ts': { held: false, allowed: {} },
};

/** The policy of a worker the list doesn't name: held, allowed nothing of the page. */
export const UNNAMED_WORKER = Object.freeze({ held: true, allowed: Object.freeze({}) });

/** The policy of a room builder the list doesn't name: reported, never failed, allowed nothing. */
export const UNNAMED_BUILDER = Object.freeze({ held: false, allowed: Object.freeze({}) });

/**
 * An entry's policy: the list's, else its kind's by its path (a worker held, a builder not).
 * @param {string} entry from the repository's root
 * @returns {Policy}
 */
export function policyOf(entry) {
  return ENTRIES[entry] ?? (entry.endsWith('.worker.ts') ? UNNAMED_WORKER : UNNAMED_BUILDER);
}
