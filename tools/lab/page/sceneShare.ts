// The share of the screen's pixels each way the scene is drawn at, as a measure reads it before it sets one of its own
// (`setResolutionShare`, core/renderer.ts) and puts back after.
import * as quality from '../../../src/core/quality';

/** The share the quality level in use draws the scene at (`sceneShare` in src/data/quality.ts); all of the screen's
 *  pixels on a commit from before the levels carried one, as an A/B's other side may be. */
export function shareNow(): number {
  const own = (quality as { sceneShareNow?: () => number }).sceneShareNow;
  return own ? own() : 1;
}
