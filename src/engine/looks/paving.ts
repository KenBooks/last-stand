// The square and roads share a patch field. Walk each shifted scan before blending, so colour,
// polished edges and normal stay on the same displaced stone at a seam.
import { RELIEF, reliefNumbers } from './relief';
import { LANTERN_POOLS, type LanternPools } from './lanternPools';
import { ClampToEdgeWrapping, DataTexture, LinearFilter, NoColorSpace, RGBAFormat } from '../api/index.ts';
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';
import { noiseTable, noiseWgsl, sampleNoiseTable } from './noiseTable';
import type { Spot } from '../../data/village';

/** Static village paving variation map (512x512 RGBA8 = 1 MB covering [-56, +56] m):
 *  RGB = combined 3-octave broad shade * stain tint divided by 1.25, replacing 4 textureGather fetches per pixel. */
const PAVING_SPAN = 112;
const PAVING_SIDE = 512;
const PAVING_SCALE = 1.25;
let pavingTintTex: DataTexture | null = null;

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Stamp a broken band of earth and moss into the unused alpha along exposed curb runs. No decals
 *  across intersections, and no transparent geometry to sort against the roads or the grass. */
function vergeDecals(data: Uint8Array, edges: readonly Spot[][]): void {
  const scale = PAVING_SIDE / PAVING_SPAN;
  for (const line of edges) for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1], [endX, endZ] = line[i];
    const count = Math.ceil(Math.hypot(endX - x, endZ - z) * scale * 2);
    for (let j = 0; j < count; j++) {
      const wx = x + (endX - x) * j / count, wz = z + (endZ - z) * j / count;
      const cx = (wx + PAVING_SPAN / 2) * scale, cy = (wz + PAVING_SPAN / 2) * scale;
      const damp = sampleNoiseTable(wx * 0.95, wz * 0.95, 1);
      const r = scale * (0.23 + 0.58 * damp);
      for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(PAVING_SIDE, cy + r); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(PAVING_SIDE, cx + r); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          const at = (y * PAVING_SIDE + x) * 4 + 3;
          data[at] = Math.max(data[at], Math.round(255 * (1 - smoothstep(0, r, d))));
        }
      }
    }
  }
}

function pavingTintMap(edges: readonly Spot[][]): DataTexture {
  if (pavingTintTex) return pavingTintTex;
  const data = new Uint8Array(PAVING_SIDE * PAVING_SIDE * 4);
  for (let row = 0; row < PAVING_SIDE; row++) {
    const wz = ((row + 0.5) / PAVING_SIDE - 0.5) * PAVING_SPAN;
    for (let col = 0; col < PAVING_SIDE; col++) {
      const wx = ((col + 0.5) / PAVING_SIDE - 0.5) * PAVING_SPAN;
      const broad = sampleNoiseTable(wx * 0.11, wz * 0.11, 0) * 0.55
        + sampleNoiseTable(wx * 0.37 + 4.0, wz * 0.37 + 4.0, 0) * 0.3
        + sampleNoiseTable(wx * 1.3 + 9.0, wz * 1.3 + 9.0, 0) * 0.15;
      const stained = smoothstep(0.55, 0.85, sampleNoiseTable(wx * 0.21 + 17.0, wz * 0.21 + 17.0, 0));
      const shade = 0.72 + (1.18 - 0.72) * broad;
      const s = stained * 0.6;
      const at = (row * PAVING_SIDE + col) * 4;
      data[at] = Math.min(255, Math.round((shade * (1 - s + 0.78 * s) / PAVING_SCALE) * 255));
      data[at + 1] = Math.min(255, Math.round((shade * (1 - s + 0.74 * s) / PAVING_SCALE) * 255));
      data[at + 2] = Math.min(255, Math.round((shade * (1 - s + 0.66 * s) / PAVING_SCALE) * 255));
    }
  }
  vergeDecals(data, edges);
  pavingTintTex = new DataTexture(data, PAVING_SIDE, PAVING_SIDE, RGBAFormat);
  pavingTintTex.colorSpace = NoColorSpace;
  pavingTintTex.minFilter = pavingTintTex.magFilter = LinearFilter;
  pavingTintTex.wrapS = pavingTintTex.wrapT = ClampToEdgeWrapping;
  pavingTintTex.generateMipmaps = false;
  pavingTintTex.needsUpdate = true;
  return pavingTintTex;
}

const PAVING: RustShader = rustShader({
  name: 'paving-unrepeated',
  hooks: RELIEF + LANTERN_POOLS + /* wgsl */ `
${noiseWgsl('ground_noise', 't_extra0')}
// (the table's red: the paving's hash, noiseTable.ts)
fn pave_noise(p: vec2f) -> f32 { return ground_noise_r(p); }

fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let xz = in.world.xz;
  let wash = pave_noise(xz * 0.23);
  let pool = lantern_wash(xz, m.c[1].x);
  let pick = wash * 7.0 + ground_noise_g(xz * 0.57) * 1.35;
  let k = floor(pick);
  let fpick = fract(pick);
  let between = smoothstep(0.42, 0.58, fpick);
  // Keep more of the scan's detail as the path recedes. Never bias by a whole mip.
  let dx = dpdx(in.uv) * 0.78;
  let dy = dpdy(in.uv) * 0.78;
  let single = between <= 0.0 || between >= 1.0;
  let a = sin(vec2f(3.0, 7.0) * (k + select(0.0, 1.0, between >= 1.0)));
  let b = sin(vec2f(3.0, 7.0) * (k + 1.0));
  var ua = in.uv + a;
  var ub = in.uv + b;
  if (g.shelter_lit.z <= 1.5 && m.c[0].w > 0.0) {
    ua = relief_uv(ua, dx, dy, in.world, m.c[0]).xy;
    if (!single) { ub = relief_uv(ub, dx, dy, in.world, m.c[0]).xy; }
  }
  var stone: vec4f;
  if (single) {
    stone = textureSampleGrad(t_base, samp, ua, dx, dy);
  } else {
    stone = mix(textureSampleGrad(t_base, samp, ua, dx, dy), textureSampleGrad(t_base, samp, ub, dx, dy), between);
  }
  // (the barest level, the level's fraction in shelter_lit.z: its stones unrepeated still, their broad shade
  // by the noise that picks them and no stains)
  if (fract(g.shelter_lit.z) > 0.1) {
    (*s).base = vec4f(stone.rgb * m.base.rgb * in.color.rgb * mix(2.5, 3.9, wash) * pool, (*s).base.a);
    return true;
  }
  // Static 3-octave broad shade + stain tint baked into t_extra1 (1 sample instead of 4 textureGather calls).
  let wear = textureSampleLevel(t_extra1, samp, xz / ${PAVING_SPAN.toFixed(1)} + 0.5, 0.0);
  let tint = wear.rgb * ${PAVING_SCALE.toFixed(2)};
  let edge = wear.a * (1.0 - 0.65 * smoothstep(0.006, 0.026, stone.g));
  let stain = mix(vec3f(0.56, 0.36, 0.21), vec3f(0.39, 0.58, 0.19), smoothstep(0.35, 0.66, wash));
  let dry = 3.65 * stone.rgb * m.base.rgb * in.color.rgb * tint * pool;
  (*s).base = vec4f(dry * mix(vec3f(1.0), stain, edge), (*s).base.a);
  // (the plain levels read no surface map, as the engine's own reads: Low and Very low)
  if (g.shelter_lit.z > 1.5) { return true; }
  if (m.flags.w % 2.0 > 0.5) {
    var rough: vec4f;
    if (single) {
      rough = textureSampleGrad(t_orm, samp, ua, dx, dy);
    } else {
      rough = mix(textureSampleGrad(t_orm, samp, ua, dx, dy), textureSampleGrad(t_orm, samp, ub, dx, dy), between);
    }
    // Recessed joints hold dark earth, polished crowns catch the sun.
    let crown = smoothstep(0.25, 0.68, rough.r);
    (*s).base = vec4f((*s).base.rgb * mix(0.56, 1.12, crown), (*s).base.a);
    (*s).roughness = mix(m.params.x * rough.g, 0.93, edge);
  }
  if (m.flags.z > 0.5) {
    var bent: vec4f;
    if (single) {
      bent = textureSampleGrad(t_normal, samp, ua, dx, dy);
    } else {
      bent = mix(textureSampleGrad(t_normal, samp, ua, dx, dy), textureSampleGrad(t_normal, samp, ub, dx, dy), between);
    }
    // A finer course of chipped stone, independent of the large stones' shifts. The aligned
    // colour and normal detail repeat nearly three times as often as the original 1.5 m tile.
    let fine = vec2f(xz.x, -xz.y) * 1.83;
    let offset = (mix(ua - a, ub - b, between) - in.uv) * 1.83 / m.c[0].y;
    let grit = textureSampleGrad(t_base, samp, fine + offset, dpdx(fine), dpdy(fine));
    let chip = textureSampleGrad(t_normal, samp, fine + offset, dpdx(fine), dpdy(fine));
    (*s).base = vec4f((*s).base.rgb * clamp(0.85 + grit.g * 13.0, 0.78, 1.25), (*s).base.a);
    let grain = vec3f(bent.xy + (chip.xy - 0.5) * 0.24, bent.z);
    (*s).normal = mapped_normal(normalize(in.normal), in.world, in.uv, grain);
  }
  return true;
}
`,
});

/** The paving's look: its maps read unrepeated, its vertices where its mesh has them. */
export const pavingLook = (edges: readonly Spot[][], span: number, pools: LanternPools): RustLook => movedByNumbers({
  shader: PAVING, maps: [noiseTable(), pavingTintMap(edges), pools.map], casts: true, numbersUsed: 5,
  numbers(out) {
    reliefNumbers(out, 0, { depth: 0.047, perMetre: 1 / span, fade: 34 });
    out[4] = pools.night;
  },
});
