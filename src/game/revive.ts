// Raising a downed partner: the hero raises the one he points at as he presses the revive key, and keeps raising him
// while he holds it, wherever he looks then. Each helper counts toward the one partner he raises (the host's
// `updateDowned` in game/run.ts), so one helper by two downed partners no longer raises both at once (#1033's review).
import { G } from '../state';
import { COOP } from '../data/balance';
import type { Player } from '../entities/player';

/** how near his feet the hero's aim is taken as no aim at all (m): his facing says where he points then */
const AIM_AT_FEET = 0.3;

const angleOff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The way the hero points (rad, as `facing`): from him to his aim, or his facing where he aims at his feet. */
function pointing(me: Player): number {
  const x = me.aim.x - me.pos.x, z = me.aim.z - me.pos.z;
  return Math.hypot(x, z) < AIM_AT_FEET ? me.facing : Math.atan2(x, z);
}

/** Whether `p` is a partner down in the run within the hero's reach to raise. */
const raisable = (me: Player, p: Player): boolean => p !== me && p.downed && p.inRun
  && Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z) < COOP.reviveRange;

/** The downed partner in the hero's reach that he points at (the nearest to the way he points), or none. */
export function pointedDowned(me: Player): Player | undefined {
  const way = pointing(me);
  let best: Player | undefined, bestOff = Infinity;
  for (const p of G.players) {
    if (!raisable(me, p)) continue;
    const off = angleOff(Math.atan2(p.pos.x - me.pos.x, p.pos.z - me.pos.z), way);
    if (off < bestOff) { best = p; bestOff = off; }
  }
  return best;
}

/** The partner the hero raises now (`raising`, his slot), while still down in the run; or none. */
export function raisedBy(me: Player): Player | undefined {
  if (me.raising < 0) return undefined;
  const p = G.players.find((q) => q.slot === me.raising);
  return p && p !== me && p.downed && p.inRun ? p : undefined;
}

/** whether the local hero's revive key has taken a partner since it went down (a raise done ends it till let go) */
let taken = false;

/**
 * Every frame, the local hero's revive (`held`: the key held): he takes the partner he points at as he holds it, and
 * keeps him while he holds it and the partner is down, wherever he turns (gone out of reach, nobody is raised till he
 * comes back). Let go, or nobody in reach, he raises none; once the one he took is up (or out), the next takes a
 * press of the key again, so turning to another with the key still held raises nobody.
 */
export function updateRaising(me: Player, held: boolean): void {
  if (!held || !me.active) {
    me.raising = -1;
    taken = false;
    return;
  }
  if (raisedBy(me)) return;
  if (taken) {
    me.raising = -1;
    return;
  }
  me.raising = pointedDowned(me)?.slot ?? -1;
  taken = me.raising >= 0;
}

/** Whether helper `q` raises `p` now: standing, in reach, and raising him (`raising`, as his game reports it). */
export const raises = (q: Player, p: Player): boolean => q.active && q.raising === p.slot
  && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < COOP.reviveRange;
