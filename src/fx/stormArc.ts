// Stormcall. One ribbon mesh for a bolt and all its forks. The cross-section
// keeps a hot centre even when the blue-violet corona fills several pixels.
import { floats, Geometry, Mesh, Vec3 } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { G } from '../state';
import { additive } from '../core/materials';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { particles, col } from './particles';
import { clamp, rand, TAU } from '../util';

let corona: ReturnType<typeof textureFromCanvas> | undefined;
function profile() {
  if (corona) return corona;
  const canvas = canvasOf(128, 8), ctx = ctx2d(canvas);
  const glow = ctx.createLinearGradient(0, 0, 128, 0);
  for (const [offset, color] of [
    [0, 'rgba(62,42,255,0)'], [0.22, 'rgba(72,58,255,0.13)'],
    [0.36, 'rgba(26,133,255,0.52)'], [0.42, '#54dfff'], [0.46, '#eeffff'],
  ] as const) {
    glow.addColorStop(offset, color);
    glow.addColorStop(1 - offset, color);
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 8);
  return corona = textureFromCanvas(canvas);
}

interface Strand {
  rest: Vec3[];
  phase: number[];
  width: number;
  start: number;
  duration: number;
  crawl: number;
  /** A fork shares its root's displacement with its parent. */
  parent?: Strand;
  joint: number;
}

function path(from: Vec3, to: Vec3, width: number, jag: number, start: number, duration: number): Strand {
  const length = from.distanceTo(to), bend = Math.min(jag, length * 0.15);
  const count = clamp(Math.ceil(length / 0.24), 6, MAX_SEGMENTS);
  const rest: Vec3[] = [], phase: number[] = [];
  // Broad changes of direction broken up with fine, uneven kinks.
  const knot = new Vec3(), next = new Vec3();
  for (let i = 0; i <= count; i++) {
    if (i % 4 === 0) {
      knot.copy(next);
      next.set(rand(-1, 1), rand(-0.68, 0.85), rand(-1, 1));
    }
    const p = from.clone().lerp(to, i / count);
    if (i && i < count) {
      const r = bend * Math.min(1, i / 3, (count - i) / 3);
      p.addScaledVector(knot, r * (1 - i % 4 / 4)).addScaledVector(next, r * (i % 4 / 4));
      p.x += rand(-0.28, 0.28) * r;
      p.y += rand(-0.22, 0.22) * r;
      p.z += rand(-0.28, 0.28) * r;
    }
    rest.push(p);
    phase.push(rand(0, TAU));
  }
  return { rest, phase, width, start, duration, crawl: bend * 0.15, joint: 0 };
}

function fork(parent: Strand, fraction: number, end: Vec3, width: number): Strand {
  const n = parent.rest.length - 1;
  const joint = clamp(Math.round(fraction * n), 1, n - 1);
  const child = path(parent.rest[joint], end, width, 0.28,
    parent.start + parent.duration * joint / n, parent.duration * 0.42);
  child.parent = parent;
  child.joint = joint;
  return child;
}

const view = new Vec3(), side = new Vec3();
const MAX_SEGMENTS = 72;
const points = Array.from({ length: MAX_SEGMENTS + 1 }, () => new Vec3());
function point(p: Vec3, s: Strand, i: number, t: number) {
  if (!i && s.parent) {
    i = s.joint;
    s = s.parent;
  }
  p.copy(s.rest[i]);
  if (!i || i === s.rest.length - 1) return;
  const phase = s.phase[i], r = s.crawl;
  p.x += Math.sin(t * 27 + phase) * r;
  p.y += Math.cos(t * 21 + phase * 2) * r;
  p.z += Math.sin(t * 31 - phase) * r;
}

// Bake the profile coordinates and indices once. At the leading edge, collapse
// unreached segments onto the interpolated tip so even a short tap runs smoothly.
function ribbons(name: string, strands: Strand[]) {
  const geo = new Geometry();
  const count = strands.reduce((sum, s) => sum + s.rest.length, 0);
  const pos = floats(count * 6, 3), uv = floats(count * 4, 2);
  const index: number[] = [];
  let v = 0;
  for (const s of strands) {
    for (let i = 0; i < s.rest.length; i++, v += 2) {
      uv.setXY(v, 0, 0.5);
      uv.setXY(v + 1, 1, 0.5);
      if (i) index.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', uv);
  geo.setIndex(index);
  const mat = additive(0xffffff, 5);
  mat.map = profile();
  const mesh = new Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  function lay(t: number, scale: number, tip?: Vec3) {
    const angle = tip ? t * 1.35 : 0, cos = Math.cos(angle), sin = Math.sin(angle);
    let v = 0;
    for (const s of strands) {
      const n = s.rest.length - 1, shown = tip ? 1 : clamp((t - s.start) / s.duration, 0, 1);
      const last = Math.ceil(shown * n);
      for (let i = 0; i <= last; i++) {
        const p = points[i];
        point(p, s, i, t);
        if (tip) {
          const { x, y } = p;
          p.set(x * cos - y * sin, y * cos + x * sin, p.z).applyQuaternion(G.camera.quaternion)
            .multiplyScalar(scale).add(tip);
        }
      }
      if (last && shown < 1) points[last].lerp(points[last - 1], last - shown * n);
      for (let i = 0; i <= n; i++, v += 2) {
        const p = points[Math.min(i, last)];
        if (i <= last && last) {
          view.subVectors(p, G.camera.position);
          side.subVectors(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)]).cross(view);
          const k = i / n;
          // The wide end of a ribbon viewed along its length can cover
          // the entire crystal in first person. Narrow it near the eye.
          const near = tip ? 1 : clamp(view.length() / 7.5, 0.075, 1);
          const pulse = shown < 1 ? Math.max(0, 1 - Math.abs(k - shown) * 6) : 0;
          const taper = 1 - (s.parent ? 0.96 : 0.53) * k;
          side.setLength(s.width * 6 * scale * near * taper * (0.91 + 0.14 * Math.sin(i * 2 - t * 24) + pulse));
        } else side.set(0, 0, 0);
        pos.setXYZ(v, p.x + side.x, p.y + side.y, p.z + side.z);
        pos.setXYZ(v + 1, p.x - side.x, p.y - side.y, p.z - side.z);
      }
    }
    pos.needsUpdate = true;
  }
  return { mesh, lay, dispose() { G.scene.remove(mesh); mat.dispose(); geo.dispose(); } };
}

// Leaders collect around the moving crystal. In first person keep them
// close enough to the staff to leave the crosshair unobstructed.
export function stormCharge() {
  const strands: Strand[] = [];
  // Leave a gap between the crystal and the outer hooks of the leaders.
  // Starting every ribbon at the centre washed the facets out to white.
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3;
    const arm: Strand = { rest: [], phase: [], width: 0.019, start: 0, duration: 1, crawl: 0.043, joint: 0 };
    for (let j = 0; j <= 14; j++) {
      const f = j / 14, r = 0.18 + 0.71 * Math.sin(f * Math.PI) + rand(-0.08, 0.08);
      const theta = a + 1.8 * f + rand(-0.08, 0.08);
      arm.phase.push(rand(0, TAU));
      arm.rest.push(new Vec3(Math.cos(theta) * r, Math.sin(theta) * r, 0.21 * Math.cos(f * Math.PI)));
    }
    const end = new Vec3(Math.cos(a + 0.28), Math.sin(a + 0.28), 0);
    strands.push(arm, fork(arm, 0.33, end.multiplyScalar(1.11), 0.013));
  }
  const batch = ribbons('Stormcall gathering charge', strands);
  const mesh = batch.mesh;
  mesh.material.opacity = 0;
  return {
    mesh, dispose: batch.dispose,
    update(t: number, tip: Vec3, power: number, eyes: boolean) {
      mesh.material.opacity = Math.sqrt(power) * (eyes ? 0.42 : 0.74);
      batch.lay(t, (0.35 + Math.sqrt(power) * 0.62) * (eyes ? 0.31 : 1), tip);
    },
  };
}

// Preserve Stormcall's travel time. The gameplay callback runs once at
// contact, even on frames that step straight past the tip's arrival.
function discharge(name: string, strands: Strand[], arrive: number, linger: number, strength: number, onArrive?: () => void) {
  const batch = ribbons(name, strands);
  const main = strands[0], mesh = batch.mesh;
  mesh.visible = false;
  G.scene.add(mesh);
  let t = 0;
  const spark = col(0xe9ffff, 4), sparkEnd = col(0x4278ff, 2);
  addEffect({
    update(dt: number) {
      const before = t;
      t += dt;
      if (before < arrive && t >= arrive) onArrive?.();
      const left = 1 - Math.max(0, t - arrive) / linger;
      if (left <= 0) return false;
      mesh.visible = true;
      mesh.material.opacity = strength / 5 * left * (0.65 + 0.35 * left);
      const surge = t >= arrive ? Math.exp(-(t - arrive) * 14) : 0;
      batch.lay(t, 0.36 + 0.64 * left + 0.4 * surge);
      const tip = Math.floor(Math.min(t / arrive, 1) * (main.rest.length - 1));
      const want = (onArrive ? 46 : 18) * dt * left;
      for (let i = 0, n = Math.floor(want + Math.random()); i < n; i++) {
        const p = main.rest[t < arrive ? tip : Math.floor(Math.random() * (tip + 1))];
        particles.glow.spawn({
          x: p.x, y: p.y, z: p.z, vx: rand(-1.5, 1.5), vy: rand(-0.5, 1.5), vz: rand(-1.5, 1.5),
          life: rand(0.15, 0.35), size: rand(0.045, 0.12), sizeEnd: 0.01, color: spark, colorEnd: sparkEnd, drag: 2, gravity: 4,
        });
      }
      return true;
    },
    dispose: batch.dispose,
  });
}

export function stormArc(from: Vec3, target: Vec3, power: number, eyes: boolean, onArrive: (hit: Vec3) => void) {
  const arrive = clamp(from.distanceTo(target) / 30, 0.16, 0.55);
  // Raise a ground hit to the surface only after measuring gameplay travel.
  const to = target.clone().setY(Math.max(target.y, groundHeight(target.x, target.z) + 0.1));
  const width = (0.027 + 0.036 * power) * (eyes ? 0.86 : 1);
  const main = path(from, to, width, 0.33 + 0.36 * power, 0, arrive);
  const strands = [main];
  const along = to.clone().sub(from).normalize();
  const across = new Vec3(-along.z, 0, along.x).normalize();
  const count = 2 + Math.round(5 * power);
  for (let i = 0; i < count; i++) {
    const k = 0.1 + 0.76 * (i + rand(0.2, 0.8)) / count;
    const end = main.rest[Math.round(k * (main.rest.length - 1))].clone()
      .addScaledVector(along, rand(0.6, 1.8)).addScaledVector(across, (i % 2 ? 1 : -1) * rand(0.4, 1.2));
    end.y += rand(-0.2, 0.95);
    strands.push(fork(main, k, end, width * 0.55));
  }
  discharge('Stormcall leader', strands, arrive, 0.5 + 0.5 * power, 3 + 1.6 * power, () => onArrive(to));
}

// A charged return stroke branches overhead as surface discharges race
// across the footprint. All the fingers of the crown share the same draw.
export function stormImpact(strike: Vec3, radius: number, power: number, charged: boolean) {
  const strands: Strand[] = [];
  if (charged) {
    const sky = path(strike, strike.clone().add(new Vec3(-0.65, 3 + 4 * power, 0.4)), 0.057, 0.68, 0, 0.14);
    strands.push(sky);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, k = 0.12 + 0.12 * i;
      const end = strike.clone().add(new Vec3(Math.cos(a) * rand(1.4, 2.8),
        (3 + 4 * power) * k + rand(0.7, 2.1), Math.sin(a) * 2.3));
      strands.push(fork(sky, k, end, 0.031));
    }
  }
  const count = 3 + Math.round(5 * power);
  const spin = rand(0, TAU);
  for (let i = 0; i < count; i++) {
    const a = spin + (i + rand(0, 0.52)) * TAU / count;
    const x = Math.cos(a), z = Math.sin(a), r = (0.68 + 1.55 * power) * rand(0.63, 1);
    const end = strike.clone().add(new Vec3(x * r, r * rand(0.45, 1.2), z * r));
    const air = path(strike, end, 0.023 + power * 0.013, 0.4, 0, rand(0.08, 0.16));
    strands.push(air);
    if (!charged) continue;
    const reach = radius * rand(0.78, 1);
    const floor = path(strike, strike.clone().add(new Vec3(x * reach, 0, z * reach)),
      0.036, 0.5, rand(0, 0.045), 0.19);
    const off = fork(floor, 0.52, floor.rest[floor.rest.length - 1].clone()
      .add(new Vec3(-z * 0.81 - x * 0.37, 0, x * 0.81 - z * 0.37)), 0.022);
    for (const branch of [floor, off]) {
      for (let j = 1; j < branch.rest.length; j++) {
        const p = branch.rest[j];
        const floorY = groundHeight(p.x, p.z) + 0.085;
        p.y = floorY + (branch === floor ? Math.max(0, strike.y - floorY) * Math.max(0, 1 - j / 3) : 0);
      }
      branch.crawl = 0.025;
      strands.push(branch);
    }
  }
  discharge('Stormcall discharge', strands, 0.16, 0.31 + 0.66 * power, 3 + 1.9 * power);
}

/** Short connections to other foes inside the burst. */
export function stormLink(from: Vec3, to: Vec3, power: number) {
  const arrive = clamp(from.distanceTo(to) / 45, 0.16, 0.55);
  discharge('Stormcall link', [path(from, to, 0.025, 0.24, 0, arrive)], arrive, 0.35 + 0.35 * power, 3);
}
