// The game's particles handed to the engine each frame: each pool's spawns since the last frame into its ring on the
// GPU (Bulwark's gpu/particles.rs: 0 blended by their alpha, 1 added), the time they move on by, whether each is
// drawn; and the dazed foes' stars as sprites of the page's own, with those blended. The engine moves and draws
// every particle alive: what's sent here is what was born.
import { particles } from '../fx/particles';
import { dazedDrawn } from '../fx/dazed';
import type { Core } from './core';

/** the floats of a sprite of the page's own (where it is, how wide, its colour and alpha) */
const SPRITE_FLOATS = 8;

export class Sprites {
  private stars = new Float32Array(0);
  /** the rings made, by their room (made as the pools are first sent) */
  private made: number[] = [];

  constructor(private core: Core) {}

  /** The pools' spawns, their time and their visibility sent, and the dazed foes' stars as sprites. */
  send(): void {
    const engine = this.core.engine;
    const pools = [particles.smoke, particles.glow];
    if (!pools[0] || !pools[1]) return;
    const dt = pools[1].dt;
    pools.forEach((pool, ring) => {
      if (this.made[ring] !== pool.max) {
        engine.particles_make(ring, pool.max);
        this.made[ring] = pool.max;
      }
      if (pool.cleared) {
        engine.particles_clear(ring);
        pool.cleared = false;
      }
      if (pool.stagedCount > 0) engine.particles_spawn(ring, pool.takeStaged());
      // (a pool hidden draws nothing: a harness or the profiler hides one by its stand-in)
      engine.particles_show(ring, pool.points.visible !== false);
      pool.dt = 0;
    });
    if (dt > 0) engine.particles_step(dt);
    pools.forEach((pool, ring) => {
      pool.alive = engine.particles_alive(ring);
      pool.moved = engine.particles_moved(ring);
    });
    this.sendStars();
    this.core.freshViews();
  }

  /** The dazed foes' stars as the page's own sprites, with those blended (a width below 0 is a star). */
  private sendStars(): void {
    const stars = dazedDrawn();
    if (this.stars.length < stars.count * SPRITE_FLOATS) this.stars = new Float32Array(stars.count * SPRITE_FLOATS * 2);
    const run = this.stars;
    for (let star = 0; star < stars.count; star++) {
      const at = star * SPRITE_FLOATS;
      run[at] = stars.pos[star * 3]; run[at + 1] = stars.pos[star * 3 + 1]; run[at + 2] = stars.pos[star * 3 + 2];
      run[at + 3] = -stars.size[star];
      run[at + 4] = stars.fill.r; run[at + 5] = stars.fill.g; run[at + 6] = stars.fill.b;
      run[at + 7] = stars.alpha[star];
    }
    this.core.engine.set_sprites(run.subarray(0, stars.count * SPRITE_FLOATS), new Float32Array(0));
  }
}
