// The barbs on the Ranger's flights, repeated in the leaves and chaff that
// turn in their wake. One static mesh per silhouette, no per-leaf draws.
import { AdditiveBlending, Color, DoubleSide, floats, Geometry, Mesh, UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import { nearGlow } from '../core/materials';
import { G } from '../state';
import { TAU, mulberry } from '../util';
import { addEffect } from './effects';

function feathers(kind: 'flight' | 'bloom' | 'chaff' | 'strike') {
  const pos: number[] = [], colors: number[] = [];
  const point = (x: number, y: number, z: number, k: number) => {
    pos.push(x, y, z); colors.push(k, k, k);
  };
  const rand = mulberry(358);
  if (kind === 'flight') {
    // Diamond-cut core and two tapering side filaments. Also instanced
    // across Hailfletch. The point is z=0, the tail z=-1.
    for (let plane = 0; plane < 2; plane++) {
      const at = (x: number, z: number, k: number) => point(plane ? x : 0, plane ? 0 : x, z, k);
      for (const sign of [-1, 1]) {
        at(0, 0, 1); at(0.052 * sign, -0.16, 0.14); at(0, -0.16, 0.84);
        at(0, -0.16, 0.84); at(0.052 * sign, -0.16, 0.14); at(0, -1, 0);
        at(0, -0.035, 0.7); at(0.108 * sign, -0.46, 0.25); at(0.085 * sign, -0.46, 0.4);
        at(0.085 * sign, -0.46, 0.4); at(0.108 * sign, -0.46, 0.25); at(0.044 * sign, -0.94, 0);
      }
    }
  } else {
    const count = kind === 'strike' ? 9 : kind === 'bloom' ? 55 : 36;
    for (let i = 0; i < count; i++) {
      const a = (i + rand()) * TAU / count, r = 0.24 + rand() * 0.7;
      const y = rand() * (1.06 - r), slant = 0.12 + rand() * 0.25;
      const half = kind === 'bloom' ? 0.027 : 0.014;
      const edge = (t: number, w: number, k: number) => {
        const theta = a + w + t * (kind === 'strike' ? 0 : slant);
        const radius = r * (kind === 'strike' ? t : 0.7 + t * 0.3);
        point(Math.sin(theta) * radius, y * t + w * 1.4, Math.cos(theta) * radius, k);
      };
      edge(0, 0, 0); edge(0.55, -half, 0.25); edge(1, 0, 1);
      edge(0, 0, 0); edge(0.55, half, 0.76); edge(1, 0, 1);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3)); g.setAttribute('color', floats(colors, 3));
  g.userData.shared = true;
  return g;
}

export const flight = feathers('flight');
const leaves = { bloom: feathers('bloom'), chaff: feathers('chaff'), strike: feathers('strike') };

export function windLight(color: number, gain: number) {
  return nearGlow(new UnlitMaterial({ color: new Color(color).multiplyScalar(gain), vertexColors: true,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
}

/** Green shoots open radially, chaff spirals towards the lure, and
 * splinters spring briefly away from a point of contact. */
export function scatter(kind: keyof typeof leaves, pos: Vec3, color: number, radius: number) {
  const lure = kind === 'chaff', fast = kind === 'strike';
  const life = fast ? 0.24 : lure ? 0.96 : 1.06;
  const m = windLight(color, fast ? 2.15 : 1.72), mesh = new Mesh(leaves[kind], m);
  mesh.position.copy(pos); mesh.visible = false;
  G.scene.add(mesh);
  let t = 0;
  addEffect({
    update(dt) {
      t += dt / life;
      if (t >= 1) return false;
      const f = 1 - (1 - t) ** 3, span = radius * (lure ? 1 - 0.89 * f : f);
      mesh.visible = true;
      mesh.rotation.y = (lure ? 3.8 : fast ? 0.08 : 1.15) * f;
      mesh.scale.set(span, (fast ? radius : lure ? 2.6 : 1.9) * f, span);
      mesh.position.y += dt * (lure ? 1.1 : fast ? -0.2 : 0.36);
      m.opacity = Math.min(1, t * (fast ? 30 : 9)) * (1 - t * t);
      return true;
    },
    dispose() { G.scene.remove(mesh); m.dispose(); },
  });
}
