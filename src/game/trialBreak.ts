// The stone parts in three beats. Advancing by the intro clock keeps a slow
// frame from dropping a beat, and skipping the scene leaves no delayed bursts.
import type { Enemy } from '../entities/enemy';
import { G } from '../state';
import { sfx } from '../core/audio';
import { DEEPSTONE_LIGHT } from '../data/foes/deepstone';
import { crackDecal, groundFlash } from '../fx/effects';
import { flash } from '../fx/lights';
import { burst, col, particles } from '../fx/particles';
import { rubble } from '../fx/rubble';

const BEATS = [0.055, 0.245, 0.535];

/** Cracks before the crest, heavy fragments as the helm breaks through, a
 *  second ring of finer grit pushed outward by the shoulders. */
export function breakPlinth(at: { x: number; z: number }, boss: boolean, progress: number, next: number): number {
  const { x, z } = at, k = boss ? 1.8 : 1;
  while (next < BEATS.length && progress >= BEATS[next]) {
    const beat = next++;
    if (beat === 0) {
      crackDecal({ x, y: 0.032 * k, z }, { size: 2.35 * k, color: DEEPSTONE_LIGHT, intensity: 1.9, life: 1.8 });
      groundFlash(at, { color: 0x43bada, radius: 1.55 * k, intensity: 0.85, life: 0.85 });
      flash({ pos: { x, y: 0.36 * k, z }, color: 0x56dcff, intensity: 3.2 * k, distance: 3 * k, life: 1.15 });
      continue;
    }
    const heavy = beat === 1;
    if (heavy) {
      sfx.crumble();
      // Light the broken facets as they pass the rim. The initial light
      // is already behind the emerging helmet by this point.
      flash({ pos: { x, y: 0.82 * k, z }, color: 0x85e5ff, intensity: 6 * k, distance: 3.5 * k, life: 1.05 });
    }
    rubble(x, z, {
      count: heavy ? (boss ? 27 : 16) : 12, color: heavy ? 0xabb9c6 : 0xbac1c9,
      radius: (heavy ? 0.82 : 1.03) * k, height: 0.14 * k, size: (heavy ? 0.28 : 0.14) * k,
      speed: (heavy ? 5.2 : 3.85) * Math.sqrt(k), life: 1.15,
    });
    // Keep the cloud low enough that the helm reads against the dark cave.
    const count = boss ? 26 : 17, dust = col(heavy ? 0x8897ac : 0x66768b);
    for (let i = 0; i < count; i++) {
      const a = (i + Math.random()) * Math.PI * 2 / count, dx = Math.cos(a), dz = Math.sin(a);
      const r = (heavy ? 0.48 : 0.8) * k, speed = (1.1 + Math.random() * 1.65) * k;
      const point = { x: x + r * dx, y: 0.13 * k, z: z + r * dz };
      particles.smoke.spawn({
        ...point, vx: dx * speed, vz: dz * speed, vy: (0.28 + Math.random() * 0.65) * k,
        drag: 1.6, life: 0.72 + Math.random() * 0.61, size: 0.32 * k, sizeEnd: (1.2 + Math.random() * 0.7) * k,
        color: dust, alpha: heavy ? 0.56 : 0.39,
      });
      particles.glow.spawn({
        ...point, vx: dx * speed, vz: dz * speed, vy: (1.2 + Math.random() * 2.7) * k,
        gravity: 7 * k, drag: 0.45, life: 0.38 + Math.random() * 0.44, size: 0.088 * k,
        sizeEnd: 0.005, color: col(DEEPSTONE_LIGHT, 2.6), colorEnd: col(0x2688b8, 0.4),
      });
    }
  }
  return next;
}

/** The great statue folds onto its planted knee. The lantern ruptures on impact
 *  and the dark shell disappears into the fragments before the camera cuts. */
export function collapseGuardian(e: Enemy): NonNullable<Enemy['deathMotion']> {
  let struck = false;
  return (dt, elapsed) => {
    const u = Math.min(1, elapsed / 0.87);
    const phase = 0.73 * (1 - u * u * (3 - 2 * u));
    e.model.animate({ t: G.time, dt, phase: 0, move: 0, hit: 0, dead: -1,
      action: { name: 'wake', t: phase, hit: 0.5 }, kindle: 1 - u });
    if (elapsed >= 0.67 && !struck) {
      struck = true;
      const { x, z } = e.pos;
      const pos = { x, y: e.height * 0.42, z };
      sfx.crumble();
      groundFlash(e.pos, { radius: 5.3, color: DEEPSTONE_LIGHT, intensity: 1.5, life: 0.68 });
      crackDecal({ x, y: 0.035, z }, { size: 5, life: 2.1, color: DEEPSTONE_LIGHT, intensity: 2.3 });
      flash({ pos, color: DEEPSTONE_LIGHT, intensity: 13, distance: 8, life: 0.82 });
      rubble(x, z, { count: 38, radius: 1.3, height: pos.y, color: 0x64748f, size: 0.55, speed: 5.8, life: 1.25 });
      burst(pos, { count: 56, color: DEEPSTONE_LIGHT, speed: 3.8, up: 4, size: 0.09, life: 0.88, gravity: 1 });
    }
    const sink = Math.min(1, Math.max(0, (elapsed - 0.78) / 0.58));
    e.model.root.position.y = -e.height * sink * sink;
    return sink < 1;
  };
}
