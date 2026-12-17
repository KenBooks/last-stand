// This game's machine, measured and told the relay, which hands a room to the player best fit to host it as its host
// leaves (server/relay/heirs.mjs): one whose machine runs the room's fight within 1.5 times the fastest's time. A phone
// is judged as a computer is, by its measure alone (an S25 runs the game at 120 frames a second). Measured as the room
// is joined and again every minute out of a fight, as a phone grown hot slows; never in a fight, which the measure
// would hold up.
import { G } from '../state';
import { jsBench } from '../perf/jsBench';
import type { Link } from './transport';

/** how often the machine is measured again while in a room (ms) */
const AGAIN_MS = 60_000;
/** the runs a measure is the middle of, each in a task of its own */
const RUNS = 3;

/** A harness's word on what this game says of its machine (ms; null: its own measure), and the last it said. */
export const MACHINE = { said: null as number | null, sayInstead: null as number | null };

let reporting: Link | null = null;
/** who else hears of each measure (the room's partners: net/groupLeader.ts), besides the relay */
let alsoTell: (ms: number) => void = () => {};
let timer: ReturnType<typeof setInterval> | undefined;

/** The middle of `RUNS` runs of the workload (ms), each after the browser had a turn. */
async function measured(): Promise<number> {
  const runs: number[] = [];
  for (let run = 0; run < RUNS; run++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    runs.push(jsBench());
  }
  return runs.sort((a, b) => a - b)[Math.floor(RUNS / 2)];
}

/** Measures the machine and tells the relay through `link`, unless it's in a fight or the link was let go. */
async function report(link: Link): Promise<void> {
  if (G.mode === 'run') return;
  const ms = MACHINE.sayInstead ?? await measured();
  if (reporting !== link) return;
  MACHINE.said = ms;
  link.power(ms);
  alsoTell(ms);
}

/** Tells the relay this machine's measure through `link` now and every minute after, till another link or none, and
 *  `tell` too (the room's partners, who lead a portal group by it: net/groupLeader.ts). */
export function reportMachine(link: Link | null, tell: (ms: number) => void = () => {}): void {
  clearInterval(timer);
  reporting = link;
  alsoTell = tell;
  MACHINE.said = null;
  if (!link) return;
  void report(link);
  timer = setInterval(() => void report(link), AGAIN_MS);
}
