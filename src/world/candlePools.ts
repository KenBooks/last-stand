// The Crypt's fixed votives share a single instanced draw. The moving, breakable fires use real lights.
import { AdditiveBlending, Color, InstancedMesh, UnlitMaterial } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { nearGlow } from '../core/materials';
import { setInstance } from './props';

export function candlePools(spots: readonly [number, number, number][]): InstancedMesh {
  const canvas = canvasOf(64, 64), paint = ctx2d(canvas);
  const fade = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.25, '#ffffffa0');
  fade.addColorStop(0.6, '#ffffff25');
  fade.addColorStop(1, '#ffffff00');
  paint.fillStyle = fade;
  paint.fillRect(0, 0, 64, 64);
  const glow = nearGlow(new UnlitMaterial({
    map: textureFromCanvas(canvas), color: new Color(0.17, 0.064, 0.012),
    blending: AdditiveBlending, transparent: true, depthWrite: false,
  }));
  const pools = new InstancedMesh(plane(2.1, 2.1).rotateX(-Math.PI / 2), glow, spots.length);
  // Just over the ring walk and its approaches, which rise 12 and 20 mm above the cobbles.
  spots.forEach(([x, z, y], i) => setInstance(pools, i, x, y + 0.024, z, 0, 0, 0, 1));
  return pools;
}
