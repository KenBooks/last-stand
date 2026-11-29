// `lab coop --scenarios server`'s page side (node/coopServer.mjs): the host wanting its runs' fights on our server, what
// a game knows of the server, and its hero striking at the foe nearest him while the server's fight goes on.
import * as THREE from 'three';
import { G } from '../../../src/state';
import { fightRole } from '../../../src/net/role';
import { fightServer } from '../../../src/net/fightServer';
import { mine } from '../../../src/game/stats';
import { coopHold } from './coopEnd';
import type { Lab } from './lab';

/** What a game knows of the fight's server: whether it met one, its part in the fight, the foes it shows. */
export interface ServerSeen {
  /** the server's peer id as this game has it ('' none) */
  server: string;
  role: string;
  /** the foes standing on this game's screen, by id, and how many of them are copies (`Enemy.net`) */
  foes: number[];
  copies: number;
  /** the damage this game's hero dealt in the run, as its own game counts it, and his place */
  dealt: number;
  at: [number, number];
}

/** The host wants its runs' fights on the server (`on`), or its own (the canary). */
export function coopWantServer(_lab: Lab, { on }: { on: boolean }): void {
  fightServer.wanted = on;
}

export function coopServerSeen(): ServerSeen {
  // (a partner's stand-in for friendly fire is no foe: game/friendlyFire.ts)
  const standing = G.enemies.filter((foe) => foe.alive && !foe.standIn);
  return {
    server: fightServer.id,
    role: fightRole(),
    foes: standing.map((foe) => foe.id).sort((a, b) => a - b),
    copies: standing.filter((foe) => foe.net).length,
    dealt: Math.round(mine.dealt),
    at: [Math.round(G.player.pos.x * 10) / 10, Math.round(G.player.pos.z * 10) / 10],
  };
}

/** Where the foe standing nearest this game's hero is struck at (a little over half his height up), or null. */
function nearestFoe(): THREE.Vector3 | null {
  let best: THREE.Vector3 | null = null;
  let bestDistance = Infinity;
  for (const foe of G.enemies) {
    if (!foe.alive || foe.standIn) continue;
    const distance = foe.pos.distanceTo(G.player.pos);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = foe.pos.clone().setY(foe.height * 0.6);
    }
  }
  return best;
}

/** the frames of a stroke: the button tapped so long (a quick shot, `shoot`'s), then let go so long */
const STROKE = { held: 2, free: 34 };
let strokeFrame = 0;

/** Each frame: the left button held in strokes, aimed at the foe nearest the hero (none standing: let go). */
function strikeNearest(): void {
  const foe = nearestFoe();
  strokeFrame = (strokeFrame + 1) % (STROKE.held + STROKE.free);
  const pressed = foe !== null && strokeFrame < STROKE.held;
  coopHold(null as unknown as Lab, { frame: pressed ? { m0: true, aim: foe } : null });
}

/** The hero strikes at the foe nearest him every frame from now (`on`), or no longer. */
export function coopServerStrike(lab: Lab, { on }: { on: boolean }): void {
  const at = lab.beforeFrame.indexOf(strikeNearest);
  if (at >= 0) lab.beforeFrame.splice(at, 1);
  if (on) lab.beforeFrame.push(strikeNearest);
  else coopHold(lab, { frame: null });
}
