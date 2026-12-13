// The Waking Stone's open face. Starlight curls into a dark throat, tightening as it falls.
// Project onto the front of the sphere so a shard or a hero can actually pass behind the light.
import { AdditiveBlending, Mesh, UnlitMaterial } from '../../engine/api/index.ts';
import { sphere } from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { mulberry, TAU } from '../../util';

/** One 384 px map, about 768 KiB including mip levels. No canvas work during the shot. */
export function stoneVortex(): Mesh {
  const size = 384, c = canvasOf(size), ctx = ctx2d(c), rng = mulberry(7219);
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 2, size / 2);
  const sky = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, color] of [
    [0, '#000000'], [0.22, '#01010a'], [0.255, '#181653'], [0.28, '#817add'],
    [0.289, '#d0ffff'], [0.305, '#528edc'], [0.38, '#282365'], [0.52, '#100e31'],
    [0.83, '#05213c'], [0.95, '#0a3445'], [1, '#2385a1'],
  ] as const) sky.addColorStop(at, color);
  ctx.fillStyle = sky;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.globalCompositeOperation = 'lighter';
  const point = (r: number, phase: number) => {
    const a = phase + 3.5 * Math.log(r) + 0.1 * Math.sin(phase * 3 + r * 10);
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  };
  // Fine streams embedded in three uneven clouds, with a few loose threads in the gaps.
  for (let i = 0; i < 430; i++) {
    const arm = i % 3, phase = arm * TAU / 3 + (rng() - rng()) * (i % 5 ? 0.85 : 2.5);
    const start = 0.29 + rng() ** 2 * 0.58, end = Math.min(1.08, start + 0.05 + rng() * 0.46);
    const mist = i < 110;
    ctx.fillStyle = arm === 1 ? '#c786ff' : arm === 2 ? '#4deeff' : '#649aff';
    ctx.globalAlpha = mist ? 0.054 : 0.08 + rng() ** 3 * 0.58;
    const width = mist ? 0.065 + rng() * 0.12 : 0.004 + rng() ** 3 * 0.018;
    ctx.beginPath();
    for (const side of [1, -1]) {
      for (let j = 0; j <= 24; j++) {
        const t = side > 0 ? j / 24 : 1 - j / 24;
        ctx.lineTo(...point(start + (end - start) * t, phase + side * width * Math.sin(Math.PI * t)));
      }
    }
    ctx.fill();
  }
  ctx.fillStyle = '#dfffff';
  for (let i = 0; i < 500; i++) {
    const r = 0.29 + rng() * 0.71, phase = rng() * TAU;
    const [x, y] = point(r, phase);
    ctx.globalAlpha = 0.18 + rng() * 0.7;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.002 + rng() ** 4 * 0.018, 0.0025, Math.atan2(y, x) + 1.3, 0, TAU);
    ctx.fill();
  }
  const shape = sphere(1.006, 64, 32);
  const { position, uv } = shape.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) * 0.5, 0.5 + position.getY(i) * 0.5);
  return new Mesh(shape, nearGlow(new UnlitMaterial({
    map: textureFromCanvas(c), transparent: true, blending: AdditiveBlending, depthWrite: false,
  })));
}
