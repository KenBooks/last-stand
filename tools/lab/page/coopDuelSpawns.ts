// `lab coop --scenarios duel-spawns` on a page (node/coopDuelSpawns.mjs plays and judges it): every frame of a duel's
// start as this game drew it, from the host's Begin to its round's count: whether the screen held over the arena was
// up, and each hero drawn and where (from play: "when you load in everyone spawns in the middle for a couple seconds,
// include spectators"). And the canaries: the duel begun as before (every hero on the party's spawn by the middle),
// and a guest's Ready kept through the duel as before.
import { G } from '../../../src/state';
import type { Lab } from './lab';

/** the game's duel and session, where the tree has them (an older tree has no duel, or no canaries) */
type DuelModule = typeof import('../../../src/game/duel');
const duels = Object.values(import.meta.glob<DuelModule>('../../../src/game/duel.ts', { eager: true }))[0];
type SessionModule = typeof import('../../../src/net/session');
const sessions = Object.values(import.meta.glob<SessionModule>('../../../src/net/session.ts', { eager: true }))[0];

/** A hero drawn in a frame: his slot, his part in the duel ('0', '1', 'watch'), whether he's this game's own, where. */
export interface HeroDrawn { slot: number; part: string; local: boolean; x: number; z: number }

/** A frame of the duel as this game drew it: its round and turn, whether the arena was hidden under the waiting
 *  screen, and the heroes drawn. */
export interface SpawnFrame { frame: number; round: number; phase: string; screened: boolean; heroes: HeroDrawn[] }

const frames: SpawnFrame[] = [];
let counted = 0;

/** What the last frame drew (taken before the next: `Lab.beforeFrame`), a duel's alone. */
function sample(): void {
  counted++;
  const duel = duels?.duelOn();
  if (!duel) return;
  const bar = document.getElementById('readying');
  const screened = !!bar && bar.classList.contains('on') && bar.classList.contains('duel');
  const heroes = G.players.filter((p) => p.obj.visible).map((p) => {
    const part = duels!.sideOf(p, duel);
    return { slot: p.slot, part: part === null ? 'watch' : String(part), local: p.local, x: p.pos.x, z: p.pos.z };
  });
  frames.push({ frame: counted, round: duel.round, phase: duel.phase, screened, heroes });
}

/** Every frame from now sampled (`on`), or no longer. */
export function coopDuelWatchSpawns(lab: Lab, set: { on: boolean }): void {
  const at = lab.beforeFrame.indexOf(sample);
  if (set.on && at < 0) lab.beforeFrame.push(sample);
  if (!set.on && at >= 0) lab.beforeFrame.splice(at, 1);
}

/** The frames sampled since the last call, taken. */
export function coopDuelSpawnFrames(): SpawnFrame[] {
  return frames.splice(0);
}

/** Where this game's arena has the two sides' gates and the party's spawn by its middle (`placeSpawns`'s row). */
export function coopDuelGround(): { gates: [number, number][]; middle: [number, number] } {
  const portals = G.arena.portals.map((portal) => [portal.pos.x, portal.pos.z] as [number, number]);
  return { gates: portals, middle: [0, 3] };
}

/** The canaries: the duel begun as before its spawns were held, and a guest's Ready kept through it. Returns whether
 *  this tree has them. */
export function coopDuelOldWays(_lab: Lab, set: { spawns: boolean; ready: boolean }): boolean {
  if (!duels?.holdOldSpawns || !sessions?.holdStaleReady) return false;
  duels.holdOldSpawns(set.spawns);
  sessions.holdStaleReady(set.ready);
  return true;
}

/** Who this game counts ready for the duel at the rack, by slot. */
export function coopDuelReady(): number[] {
  return duels ? [...duels.duelSetup.ready].sort((a, b) => a - b) : [];
}
