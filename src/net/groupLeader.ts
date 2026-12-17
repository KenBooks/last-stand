// Who leads a portal group whose fight no server runs (net/expeditions.ts): its leader's game simulates the group's
// fight, so the room's host puts first the member whose machine runs it well, as the relay hands a room on
// (server/relay/heirs.mjs): of those whose machine's measure (net/machinePower.ts) is within `FIT_OF_BEST` of the
// fastest's, the least round trip to the relay (every message of the fight goes through it), then the order asked.
// It was always the member who stepped into the portal first, a phone as soon as a desktop.
// Each game tells the room its measure and round trip (`pw` on `ctl`, as it's measured: once a minute out of a fight).

/** a machine as fast as this share of the fastest's time, or faster, runs a fight well enough to lead one */
export const FIT_OF_BEST = 1.5;
/** round trips this close to the least (ms) are as near as it */
export const TRIP_SLACK = 15;
/** the most a measure or round trip may say (ms): past it, as none */
const MOST_MS = 10_000;

/** What a game said of its machine: its measure's time and its round trip to the relay (ms; null: none said). */
export interface Fitness { ms: number | null; rtt: number | null }

/** A number a game said, kept where it's usable (ms), else null. */
export function msOf(value: unknown): number | null {
  const ms = Number(value);
  return value !== null && Number.isFinite(ms) && ms > 0 && ms <= MOST_MS ? ms : null;
}

/** `party` with its fittest member first (the rest in their order), by what each said (`fitness`: none said, judged
 *  last). Unchanged where no member said a measure. */
export function fittestFirst(party: readonly string[], fitness: (id: string) => Fitness | undefined): string[] {
  const said = party.map((id) => ({ id, ms: fitness(id)?.ms ?? null, rtt: fitness(id)?.rtt ?? null }));
  const measured = said.filter((member) => member.ms !== null);
  if (!measured.length) return [...party];
  const best = Math.min(...measured.map((member) => member.ms as number));
  const fit = measured.filter((member) => (member.ms as number) <= best * FIT_OF_BEST);
  const tripOf = (member: { rtt: number | null }) => member.rtt ?? Infinity;
  const least = Math.min(...fit.map(tripOf));
  const leader = fit.find((member) => tripOf(member) <= least + TRIP_SLACK) ?? fit[0];
  return [leader.id, ...party.filter((id) => id !== leader.id)];
}
