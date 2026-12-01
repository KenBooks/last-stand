// The engine's fill budget for the particles set for a measure (tools/lab: `perf --budget share`): the most pixels a
// frame's particles may cover, times the scene's, past which the engine draws a share of them, each brighter by the
// light of those let go (Bulwark's `particles_budget`). An A/B's older side, its engine without the call, has none.
import { RUST } from '../../../src/engine/index';

/** The engine's call this needs, where its build has it. */
interface Budgets {
  particles_budget?: (share: number) => void;
}

/** The budget set to `share` times the scene's pixels; returns what takes it off again. */
export function budgeted(share: number): () => void {
  const engine = RUST.bridge?.handle as Budgets | undefined;
  engine?.particles_budget?.(share);
  return () => engine?.particles_budget?.(0);
}
