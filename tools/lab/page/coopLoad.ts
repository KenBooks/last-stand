// `lab coop --scenarios load --party 2..8`: what a room's size costs each game (node/coopLoad.mjs). Each page's heroes
// walk (and in a run strike) while the node side counts the link's traffic; this side times each game's frames by
// the browser's own clock, kept apart by where the game is (the village, a run), and starts the portal groups of a
// room past four (`takePortal`, as the expedition screen does).
import { G } from '../../../src/state';
import { session, selfId, takePortal } from '../../../src/net/session';
import { cheats } from '../../../src/dev/index';
import { spawnEnemy } from '../../../src/entities/spawner';
import { fightHost, fightRole } from '../../../src/net/role';
import { fightServer } from '../../../src/net/fightServer';
import { inObstacle } from '../../../src/world/collision';
import type { BiomeId } from '../../../src/data/biomes';
import { Vec3 } from './sceneApi';
import type { Frame } from './lab';

/** where a game is as a frame runs */
type Place = 'village' | 'run';

/** A place's frames as timed: each frame's step, ms. */
export interface FrameTimes {
  frames: number;
  mean: number;
  p95: number;
  most: number;
}

const load = {
  /** whether this page's hero walks (and strikes in a run) */
  moving: false,
  /** this page's place in the walk's beat, so the heroes don't move as one */
  offset: 0,
  /** the browser's clock as the last frame ended, ms (null: none timed yet) */
  last: null as number | null,
  times: { village: [] as number[], run: [] as number[] },
};

const placeNow = (): Place => (G.mode === 'run' ? 'run' : 'village');

/** This page's hero walks a round of the village (and strikes, in a run), or stands; the frames' times cleared. */
export function coopLoadBegin(_lab: unknown, { moving, offset }: { moving: boolean; offset: number }): void {
  load.moving = moving;
  load.offset = offset;
  load.last = null;
  load.times = { village: [], run: [] };
}

/** Each frame, as it ends (`frame` its place in the turn): its time on the browser's clock, kept by where the game
 *  is. A turn's first frame isn't counted: its time from the last turn's end holds the lab's own wait between. */
export function watchLoadFrame(frame: number): void {
  const now = window.__labClock.realNow();
  if (load.last !== null && frame > 0) load.times[placeNow()].push(now - load.last);
  load.last = now;
}

/** The keys of a walk that turns about every 1.5 s (each page's beat its own). */
function walkAt(frame: number): string[] {
  const beat = (frame + load.offset) % 360;
  if (beat < 90) return ['w'];
  if (beat < 180) return ['d'];
  if (beat < 270) return ['s'];
  return ['a'];
}

/** This page's input while it moves: the walk, the left button held in a run (its class's basic attack). */
export function loadInput(frame: number): Frame | null {
  if (!load.moving) return null;
  return { keys: walkAt(frame), m0: G.mode === 'run' };
}

/** The times of `samples`, ms. */
function timesOf(samples: number[]): FrameTimes {
  if (!samples.length) return { frames: 0, mean: 0, p95: 0, most: 0 };
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = samples.reduce((total, each) => total + each, 0);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return { frames: samples.length, mean: sum / samples.length, p95, most: sorted[sorted.length - 1] };
}

/** This page's frames' times since `coopLoadBegin`, by place. */
export function coopLoadTimes(): Record<Place, FrameTimes> {
  return { village: timesOf(load.times.village), run: timesOf(load.times.run) };
}

/** This page's link id and its slot in the village. */
export function coopLoadWho(): LoadWho {
  return {
    id: selfId(),
    slot: G.player.slot,
    max: session.max,
    servers: [...fightServer.all],
    fs: fightServer.group,
    role: fightRole(),
  };
}

/** A game as `load` reads it: its link id, village slot and the room's size; the fight servers it met, the one its
 *  portal group fights on ('' none) and its part in its fight. */
export interface LoadWho { id: string; slot: number; max: number; servers: string[]; fs: string; role: string }

/** The room's host wants its fights on our server (`load-servers`: the lab's servers on the link). */
export function coopLoadWantServer(): void {
  fightServer.wanted = true;
}

/** A portal group: its players' link ids (its leader's first), the battleground and the wave. */
interface Departing {
  party: string[];
  biome: BiomeId;
  wave: number;
}

/** This page's player leads `party` through a portal, as the expedition screen does. */
export function coopLoadPortal(_lab: unknown, { party, biome, wave }: Departing): void {
  takePortal(party, biome, wave);
}

/** where a crowd's foes stand: a ring 6 to 18 m from the arena's middle, clear of its props */
function crowdSpots(): Vec3[] {
  const spots: Vec3[] = [];
  for (let z = -18; z <= 18; z += 2) {
    for (let x = -18; x <= 18; x += 2) {
      const radius = Math.hypot(x, z);
      if (radius >= 6 && radius <= 18 && !inObstacle({ x, z }, 0.9)) spots.push(new Vec3(x, 0, z));
    }
  }
  return spots.sort((a, b) => a.lengthSq() - b.lengthSq());
}

/**
 * In a run: no hit on this page's hero lands (the dev mode's god mode, so the fight runs its whole measure), and
 * where this game simulates the fight, `count` husks of its wave are stood round the arena (the crowd a later wave
 * brings, which the reports to its partners carry). Returns the foes this game now has.
 */
export function coopLoadCrowd(_lab: unknown, { count }: { count: number }): number {
  cheats.god = true;
  if (fightHost() && G.run) {
    const wave = G.run.wave;
    for (const spot of crowdSpots().slice(0, count)) spawnEnemy('husk', spot, { wave });
  }
  return G.enemies.filter((foe) => foe.alive).length;
}

/** This page's frames `ms` long on the lab's clock from now (a display's rate: 1000 / 144); returns the old. */
export function coopLoadFrame(_lab: unknown, { ms }: { ms: number }): number {
  const before = window.__labClock.frame;
  window.__labClock.frame = ms;
  return before;
}

/** God mode off again, as the command ends. */
export function coopLoadEnd(): void {
  cheats.god = false;
  load.moving = false;
}
