// The game's particles made many times as many (tools/lab: `perf --particles n`): each spawn of either pool made
// `n` spawns, each copy a little apart from the first in its place, speed and size, so a fight's effects are as
// dense as a game that spawns `n` times as many would make them. The engine makes the copies as it takes the spawns
// (Bulwark's `particles_times`, `particles::multiplied`), so what's measured is the engine holding them, not the
// lab making them in script: made on the page, 10,000 copies a spawn were the lab's own cost. An A/B's older side,
// its particles moved on the page or its engine without the call, has the page make them (from the owner: "increase
// the target 100x... and see how we can get there").
import { particles, type ParticleSpawn } from '../../../src/fx/particles';
import { RUST } from '../../../src/engine/index';

/** how far a copy stands from the spawn it's made from (m), and the share its speed and size may differ by */
const SPREAD_M = 0.35;
const SPREAD_SHARE = 0.25;

/** The engine's calls this needs, where its build has them. */
interface Multiplies {
  particles_times?: (times: number) => void;
}

/** A number between -1 and 1 from `seed` and `step`, the same on every run (no `Math.random`). */
function wobble(seed: number, step: number): number {
  const hashed = Math.sin(seed * 12.9898 + step * 78.233) * 43758.5453;
  return (hashed - Math.floor(hashed)) * 2 - 1;
}

/** `spawn`'s copy `copy`: moved by up to `SPREAD_M` and its speed and size by up to `SPREAD_SHARE`. */
function copyOf(spawn: ParticleSpawn, copy: number): ParticleSpawn {
  const seed = copy + 1;
  const scale = (value: number | undefined, step: number) =>
    value === undefined ? undefined : value * (1 + SPREAD_SHARE * wobble(seed, step));
  return {
    ...spawn,
    x: spawn.x + SPREAD_M * wobble(seed, 1),
    y: spawn.y + SPREAD_M * wobble(seed, 2),
    z: spawn.z + SPREAD_M * wobble(seed, 3),
    vx: scale(spawn.vx, 4),
    vy: scale(spawn.vy, 5),
    vz: scale(spawn.vz, 6),
    size: scale(spawn.size, 7),
    sizeEnd: scale(spawn.sizeEnd, 8),
  };
}

/** Each pool's spawns made by the page `times` times from here on; returns what puts them back. */
function copiedOnThePage(times: number): () => void {
  const pools = [particles.glow, particles.smoke];
  const spawns = pools.map((pool) => pool.spawn);
  for (const pool of pools) {
    const own = pool.spawn.bind(pool);
    pool.spawn = (spawn: ParticleSpawn) => {
      own(spawn);
      for (let copy = 1; copy < times; copy++) own(copyOf(spawn, copy));
    };
  }
  return () => {
    pools.forEach((pool, at) => {
      pool.spawn = spawns[at];
    });
  };
}

/** Each particle spawned `times` times from here on, by the engine where it can; returns what puts them back. */
export function particlesTimes(times: number): () => void {
  const engine = RUST.bridge?.handle as Multiplies | undefined;
  if (!engine?.particles_times) return copiedOnThePage(times);
  engine.particles_times(times);
  return () => engine.particles_times?.(1);
}
