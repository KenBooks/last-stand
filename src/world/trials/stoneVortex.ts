// The Waking Stone opens into a dark sphere. Gas sweeps round it in tilted orbits.
// Only the lensing halo follows the eye. The disc and its sparks pass behind the sphere.
import { AdditiveBlending, Color, DoubleSide, floats, Geometry, Mesh, Node, UnlitMaterial } from '../../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { mulberry, TAU } from '../../util';

/** One strip texture across every stream. A narrow white core bleeds out into the surrounding gas. */
function streamLight() {
  const c = canvasOf(64), ctx = ctx2d(c);
  const beam = ctx.createLinearGradient(0, 0, 0, 64);
  for (const [at, strength] of [[0, 0], [0.33, 0.22], [0.48, 0.95], [0.5, 1]]) {
    for (const u of [at, 1 - at]) beam.addColorStop(u, `rgba(255,255,255,${strength})`);
  }
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, 64, 64);
  return textureFromCanvas(c);
}

/** Curved ribbons in units of the hole's radius. The gas falls towards the equator as
 * it winds in. The rear edge disappears behind the core, while the near edge crosses it. */
function currents(seed: number, kind: 'mist' | 'filament' | 'ember' | 'halo'): Geometry {
  const rng = mulberry(seed);
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  const halo = kind === 'halo', ember = kind === 'ember', mist = kind === 'mist';
  const count = halo ? 14 : ember ? 160 : mist ? 15 : 78;
  const steps = ember ? 4 : 88;
  for (let i = 0; i < count; i++) {
    const phase = TAU * rng();
    const span = halo && i === 0 ? TAU : ember ? 0.015 + 0.08 * rng() : 1 + 4.7 * rng();
    const r = halo ? 1.02 + 0.31 * rng() ** 3 : 1.05 + (ember ? 1.64 : 0.71) * rng() ** 2;
    const spread = halo ? 0.04 : ember ? 0 : 0.15 + 0.55 * rng();
    const wide = halo ? (i === 0 ? 0.026 : 0.025 + rng() ** 2 * 0.24)
      : mist ? 0.24 + rng() * 0.53 : ember ? 0.007 + 0.021 * rng() : 0.014 + 0.074 * rng() ** 3;
    const rise = (rng() - 0.5) * (ember ? 1.1 : 0.24);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, a = phase + t * span, x = Math.sin(a), z = Math.cos(a);
      const radius = halo && i === 0 ? 1.036 : r + t * spread;
      const height = rise * (radius - 0.8) + 0.07 * Math.sin(a * 2 + 2 * radius);
      const width = wide * (halo && i === 0 ? 1 : Math.sin(t * Math.PI) ** 0.65);
      const k = pos.length / 3;
      for (const sign of [-1, 1]) {
        const d = radius + sign * width;
        if (halo) pos.push(d * x, d * z, 0.12 - (d - 1) * 0.8);
        else pos.push(x * d, height + sign * width * 0.23, z * d);
        uv.push(t, (1 + sign) / 2);
      }
      if (j < steps) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(indices);
  return g;
}

export function stoneVortex(whirl: Node, rim: Node) {
  const map = streamLight();
  function layer(seed: number, kind: Parameters<typeof currents>[1], tint: number, power: number) {
    const mesh = new Mesh(currents(seed, kind), nearGlow(new UnlitMaterial({
      map, color: new Color(tint).multiplyScalar(power), transparent: true,
      blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    })));
    (kind === 'halo' ? rim : whirl).add(mesh);
    return mesh;
  }
  const gas = layer(7219, 'mist', 0x5436ff, 0.25);
  const blue = layer(3701, 'filament', 0x38cbff, 2.8);
  const violet = layer(421, 'filament', 0xc581ff, 1.15);
  const sparks = layer(722, 'ember', 0xbaffff, 3.5);
  const lens = layer(834, 'halo', 0x603cff, 0.28);
  const edge = layer(835, 'halo', 0xa6ecff, 0.93);
  violet.rotation.x = 0.15;
  const bands = [gas, blue, violet, sparks, lens, edge];
  return (open: number) => {
    // Shear between orbits, with all speeds taken from the stone's eased turn.
    const spin = whirl.rotation.y;
    gas.rotation.y = -0.53 * spin;
    violet.rotation.y = -0.24 * spin;
    sparks.rotation.y = 0.19 * spin;
    lens.rotation.z = -0.48 * spin;
    edge.rotation.z = -0.84 * spin;
    for (const band of bands) band.material.opacity = Math.max(0.01, open);
  };
}
