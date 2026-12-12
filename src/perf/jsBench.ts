// A fixed CPU workload of our kind of JS (typed arrays, maths in a loop), timed: how fast this machine runs the game's
// work right now. The performance report says it (ui/perfHud.ts), and co-op's choice of who hosts a room after its
// host leaves reads it (net/machinePower.ts).
import { perfClock } from '../core/perfClock';

/** The workload's time now (ms): less is faster. */
export function jsBench(): number {
  const a = new Float32Array(4096);
  const t = perfClock.now();
  for (let r = 0; r < 120; r++) for (let i = 0; i < a.length; i++) a[i] = a[i] * 0.98 + Math.sin(i * 0.01 + r);
  const ms = perfClock.now() - t;
  return a[7] > 1e9 ? -1 : ms;   // reads the result so the loop can't be optimised away
}
