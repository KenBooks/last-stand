// What the worker-imports gate holds each entry to (#1506). An entry not named here is read and reported, never
// failed: the houses' room builders all reach the page today, and are turned to "held" one PR at a time as each is
// untangled (the tavern first), until a worker builds every room.

/**
 * @typedef {object} Policy
 * @property {boolean} held its findings fail the gate (false: they're the PR checks' warnings alone)
 * @property {Record<string, string>} allowed the page's modules it may reach, by path under `src`, each with why
 */

/** Each entry's policy, by its path from the repository's root. */
// (in alphabetical order, held by its test: check:sorted reads one-line entries alone)
export const ENTRIES = {
  'src/ui/barSculpt.worker.ts': {
    held: false,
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
    held: false,
    allowed: { 'ui/guide/portraitMatte.ts': 'the matte\'s maths, run in this worker: no global of the page' },
  },
  'src/ui/minimapBezel.worker.ts': {
    held: false,
    allowed: {
      'ui/barSculpt.ts': 'the bar\'s sculpt, run in this worker: no global of the page',
      'ui/minimapBezelSculpt.ts': 'the bezel\'s sculpt, run in this worker: no global of the page',
      'ui/sculpt/light.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/relief.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/sweep.ts': 'the sculpts\' kit, pure maths: no global of the page',
    },
  },
};

/** The policy of an entry the list doesn't name: reported, never failed, allowed nothing. */
export const UNNAMED = Object.freeze({ held: false, allowed: Object.freeze({}) });
