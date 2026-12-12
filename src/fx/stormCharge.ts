// Stormcall at the staff. Three broken webs of lightning share one
// texture and one draw. Their tips wind in at different speeds while
// the spaces between them keep the faceted crystal visible.
import { floats, Geometry, Mesh, type Vec3 } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { G } from '../state';
import { mulberry, TAU } from '../util';
import { streakLight } from './mageStreams';

const SIDE = 384, LAYERS = 3;
let atlas: ReturnType<typeof textureFromCanvas> | undefined;

function leaders() {
  if (atlas) return atlas;
  const canvas = canvasOf(SIDE * LAYERS, SIDE), c = ctx2d(canvas);
  const random = mulberry(1093);
  const half = SIDE / 2;
  c.lineJoin = c.lineCap = 'round';
  c.globalCompositeOperation = 'lighter';
  // The sheath is wide and faint. Broken capillaries run beside the
  // brightest part, never a filled disc or a continuous circle.
  function stroke(line: Path2D, width: number) {
    for (const [w, shade] of [[23, '#3427ff19'], [9, '#264cff52'], [4, '#239affc4'], [1.8, '#c6fbff']] as const) {
      c.lineWidth = w * width;
      c.strokeStyle = shade;
      c.stroke(line);
    }
  }
  for (let layer = 0; layer < LAYERS; layer++) {
    c.setTransform(1, 0, 0, 1, SIDE * layer + half, half);
    const arms = layer === 0 ? 3 : 2;
    for (let i = 0; i < arms; i++) {
      const origin = i * TAU / arms + layer * 1.4, reach = 128 + 36 * random();
      const sign = layer === 1 ? -1 : 1;
      const arc = new Path2D();
      for (let j = 0; j <= 26; j++) {
        const k = j / 26, r = 24 + k * (reach - 24) + (random() - 0.5) * 13;
        const a = origin + sign * (k * 1.55 + Math.sin(10 * k) * 0.12 + (random() - 0.5) * 0.13);
        const x = r * Math.cos(a), y = r * Math.sin(a);
        if (j === 0) arc.moveTo(x, y);
        else arc.lineTo(x, y);
        if (j === 10 || j === 17 || j === 21) {
          const branch = new Path2D();
          branch.moveTo(x, y);
          const angle = a + sign * (j === 17 ? 2.55 : -0.48);
          for (let s = 1; s <= 8; s++) {
            branch.lineTo(x + 5 * s * Math.cos(angle) + random() * 8 - 4,
              y + 5 * s * Math.sin(angle) + random() * 8 - 4);
          }
          stroke(branch, 0.48);
        }
        if (j % 6 === 3) {
          const spark = c.createRadialGradient(x, y, 0, x, y, 13);
          spark.addColorStop(0, '#ecffff');
          spark.addColorStop(0.21, '#46bcffcc');
          spark.addColorStop(1, '#4221ff00');
          c.fillStyle = spark;
          c.fillRect(x - 13, y - 13, 26, 26);
        }
      }
      stroke(arc, layer === 0 ? 1.2 : 0.87);
    }
  }
  return atlas = textureFromCanvas(canvas);
}

export function stormCharge() {
  const geo = new Geometry();
  const pos = floats(LAYERS * 12, 3), uv = floats(LAYERS * 8, 2), light = floats(LAYERS * 12, 3);
  const index: number[] = [];
  for (let i = 0; i < LAYERS; i++) {
    const v = i * 4;
    index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    for (let j = 0; j < 4; j++) uv.setXY(v + j, (i + j % 2) / LAYERS, j >> 1);
  }
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', uv);
  geo.setAttribute('color', light);
  geo.setIndex(index);
  const material = streakLight(0);
  material.map = leaders();
  const mesh = new Mesh(geo, material);
  mesh.name = 'Stormcall gathering charge';
  mesh.frustumCulled = false;
  return {
    mesh,
    update(t: number, tip: Vec3, power: number, eyes: boolean) {
      mesh.position.copy(tip);
      mesh.quaternion.copy(G.camera.quaternion);
      const full = Math.max(0, (power - 0.82) / 0.18);
      const radius = (0.32 + 0.92 * Math.sqrt(power) - 0.12 * full) * (eyes ? 0.46 : 1);
      material.opacity = Math.min(1, power * 5) * (eyes ? 0.48 : 0.93);
      for (let i = 0; i < LAYERS; i++) {
        const phase = i * TAU / LAYERS;
        const flow = 0.5 + 0.5 * Math.cos(t * 9 + phase);
        const angle = (i === 1 ? -1 : 1) * (t * (0.8 + 0.36 * i) + power * 2);
        const r = radius * (0.75 + 0.18 * flow + 0.09 * Math.sin(t * 6.3 + phase));
        const cos = r * Math.cos(angle), sin = r * Math.sin(angle);
        const strength = (0.44 + 0.56 * flow) * (1.4 + power + full * 0.62);
        for (let j = 0; j < 4; j++) {
          const x = j % 2 ? 1 : -1, y = j < 2 ? -1 : 1;
          pos.setXYZ(i * 4 + j, x * cos - y * sin, x * sin + y * cos, r * 0.18 * (i - 1) * y);
          light.setXYZ(i * 4 + j, strength * 0.61, strength, strength * 1.65);
        }
      }
      pos.needsUpdate = light.needsUpdate = true;
    },
    dispose() { G.scene.remove(mesh); geo.dispose(); material.dispose(); },
  };
}
