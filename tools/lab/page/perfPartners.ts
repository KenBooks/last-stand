// A party's partners played in `lab perf` (`--partners k`, #975): k copies of the other classes' heroes as a co-op
// game holds its partners (`Player` not local, moved by what its own game reports), walking round the hero in a
// ring as a party fights round its middle, every frame. Each copy is posed, draped and drawn in full on every
// player's game; the 12 FPS report was a party of four, which no solo measure showed. Each copy's update is timed by
// the browser's clock (`lab coop` times a copy the same way, `coopCost.ts`).
import { G } from '../../../src/state';
import { Player } from '../../../src/entities/player';
import { CLASS_IDS } from '../../../src/data/classes';
import { loadProfile } from '../../../src/loot/profile';

/** how far round the hero the partners walk (m), and at what pace (m/s) */
const RING = { reach: 4, pace: 3 };

/** The partners standing, what their updates took and how to take them away. */
export interface Partners {
  /** the copies' update time (ms) over the frames since `reset`, a frame's mean, each copy's and all of theirs */
  readonly spent: () => { each: number; all: number; own: number; frames: number };
  /** the update times counted afresh (a phase's start) */
  readonly reset: () => void;
  /** the copies gone and the update put back */
  readonly remove: () => void;
}

/** where a copy walks at time `t` (s): its place, its way (m/s) and its facing, on the ring round the hero */
function onRing(hero: Player, index: number, count: number, t: number): { x: number; z: number; vx: number; vz: number } {
  const start = (index / count) * Math.PI * 2;
  const turn = start + (t * RING.pace) / RING.reach;
  const x = hero.pos.x + Math.cos(turn) * RING.reach;
  const z = hero.pos.z + Math.sin(turn) * RING.reach;
  const vx = -Math.sin(turn) * RING.pace;
  const vz = Math.cos(turn) * RING.pace;
  return { x, z, vx, vz };
}

/** `count` partners (1 to 3) of the other classes added to the game's players, walking round its hero. */
export function addPartners(count: number): Partners {
  const hero = G.player;
  const classes = [...CLASS_IDS.filter((id) => id !== hero.cls.id), hero.cls.id].slice(0, count);
  const copies = classes.map((id) => new Player(id, loadProfile(id).equipped, false));
  for (const copy of copies) {
    G.players.push(copy);
    copy.reset();
  }
  const now = window.__labClock.realNow;
  const timed = { all: 0, own: 0, frames: 0, lastTime: -1 };
  const original = Player.prototype.update;
  Player.prototype.update = function partnerUpdate(this: Player, ...args: Parameters<Player['update']>): void {
    const index = copies.indexOf(this);
    if (index < 0) {
      const began = now();
      try {
        return original.apply(this, args);
      } finally {
        if (this === hero) timed.own += now() - began;
      }
    }
    const place = onRing(hero, index, copies.length, G.time);
    Object.assign(this.remote, { ...place, f: Math.atan2(place.vx, place.vz), ax: place.vx, az: place.vz });
    if (G.time !== timed.lastTime) {
      timed.lastTime = G.time;
      timed.frames++;
    }
    const start = now();
    try {
      original.apply(this, args);
    } finally {
      timed.all += now() - start;
    }
  };
  const spent = () => {
    const frames = Math.max(1, timed.frames);
    const each = timed.all / frames / copies.length;
    return { each, all: timed.all / frames, own: timed.own / frames, frames: timed.frames };
  };
  const reset = () => {
    timed.all = 0;
    timed.own = 0;
    timed.frames = 0;
  };
  const remove = () => {
    Player.prototype.update = original;
    for (const copy of copies) {
      for (const foe of G.enemies) if (foe.target === copy) foe.target = null;
      G.players.splice(G.players.indexOf(copy), 1);
      copy.dispose();
    }
  };
  return { spent, reset, remove };
}
