// Whether the fight service takes one more room: by what it measures, never by a count, so the rooms already up keep
// their ticks (the owner: the server must "decline new rooms if its under heavy load already, somehow to ensure good
// experience for existing players"). Each room's worker says each second how long its steps took and the 90th
// percentile of one (`record`); a room is refused while any of these holds:
//   its cores: the rooms' steps over the last minute fill `cpuClose` of its cores' time; it opens again only under
//     `cpuOpen`, so it doesn't flap at the line;
//   its ticks: any room's 90th percentile step is over `stepP90Ms` (half the 50 ms a host's game sends at);
//   its memory: what's free of its limit is under two rooms and a margin (a room measured 33 MB, `lab fight`);
//   its builds: a battleground takes 0.4 to 1.7 s of a core to build as a run starts, so the builds under way are
//     held to a share of its cores.
// Pure: the service hands it the machine (`cores`, `memoryMb`) and what's used now; `test/headroom.test.mjs`.

/** the lines it refuses at, measured by `lab fight` (#1009) */
export const LIMITS = {
  cpuClose: 0.7,
  cpuOpen: 0.6,
  stepP90Ms: 25,
  roomMb: 38,
  marginMb: 64,
  buildsShare: 0.5,
  windowS: 60,
};

export class Headroom {
  /** `cores` the service may use (a container's share of them), `memoryMb` its memory's limit. */
  constructor({ cores, memoryMb, limits = LIMITS }) {
    this.cores = cores;
    this.memoryMb = memoryMb;
    this.limits = limits;
    /** each room's seconds: [when (s), its steps' ms, its 90th percentile step] */
    this.samples = new Map();
    this.builds = 0;
    this.full = false;
  }

  /** Room `room`'s last second, at `now` (s): its steps' busy ms, and its 90th percentile step (ms). */
  record(room, now, busyMs, p90Ms) {
    const kept = this.samples.get(room) ?? [];
    kept.push([now, busyMs, p90Ms]);
    while (kept.length && kept[0][0] <= now - this.limits.windowS) kept.shift();
    this.samples.set(room, kept);
  }

  /** Room `room` gone: its seconds let go. */
  forget(room) {
    this.samples.delete(room);
  }

  /** A battleground's build begun (`+1`) or done (`-1`). */
  building(change) {
    this.builds = Math.max(0, this.builds + change);
  }

  /** The share of its cores' time the rooms' steps filled over the window, at `now` (s). */
  cpuShare(now) {
    let busy = 0;
    for (const kept of this.samples.values()) {
      for (const [at, ms] of kept) if (at > now - this.limits.windowS) busy += ms;
    }
    return busy / (this.cores * this.limits.windowS * 1000);
  }

  /** The worst room's latest 90th percentile step (ms), 0 with none. */
  worstStep() {
    let worst = 0;
    for (const kept of this.samples.values()) worst = Math.max(worst, kept.at(-1)?.[2] ?? 0);
    return worst;
  }

  /** Whether one more room is taken at `now` (s), `usedMb` of its memory in use: `{ ok, why }`. */
  admit(now, usedMb) {
    const limits = this.limits;
    const share = this.cpuShare(now);
    if (share >= limits.cpuClose) this.full = true;
    else if (share < limits.cpuOpen) this.full = false;
    if (this.full) return { ok: false, why: `busy: its cores ${Math.round(share * 100)}% full` };
    const worst = this.worstStep();
    if (worst > limits.stepP90Ms) return { ok: false, why: `busy: a room's steps at ${worst.toFixed(0)} ms` };
    const free = this.memoryMb - usedMb;
    if (free < 2 * limits.roomMb + limits.marginMb) return { ok: false, why: `busy: ${Math.max(0, Math.round(free))} MB free` };
    const most = Math.max(1, Math.floor(this.cores * limits.buildsShare));
    if (this.builds >= most) return { ok: false, why: `busy: ${this.builds} battlegrounds building` };
    return { ok: true, why: '' };
  }
}

/** The 90th percentile of `values` (0 with none). */
export function p90(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
}
