// The miniature sea. Wave heights are in metres and the shore distance in chart pixels.
// Its clock is the engine's, so the relief stays in the room's static geometry.
import { rustShader, type RustLook } from '../custom';

const sea = rustShader({
  name: 'war-table-sea',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let t = g.cam_pos.w;
  let p = (*v).position.xz;
  let offshore = (*v).uv.x;
  let depth = smoothstep(1.0, 26.0, offshore) * (*v).uv.y;
  // Two crossing swells and a shorter ripple. Their derivatives turn the reflected room lights.
  let wind = sin(11.0 * p.x + 14.0 * p.y - t * 0.74) + sin(20.0 * p.x - 8.0 * p.y + t * 0.55);
  let phase = vec3f(45.0 * p.x + 22.0 * p.y, 19.0 * p.x - 74.0 * p.y, 115.0 * p.x + 38.0 * p.y)
    - t * vec3f(2.1, 2.8, 3.7) + wind * vec3f(0.57, -0.42, 1.1);
  let waves = sin(phase);
  let slope = cos(phase);
  let height = dot(waves, vec3f(0.00084, 0.00052, 0.00026));
  (*v).position.y += height * depth;
  let dx = dot(slope, vec3f(0.038, 0.010, 0.030));
  let dz = dot(slope, vec3f(0.018, -0.038, 0.010));
  (*v).c0 = vec4f(dx * depth, dz * depth, height * 620.0, offshore);
  // Let the crossing swell interrupt each long crest in several places.
  (*v).c1 = vec4f(waves.z, wind, waves.y, 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let water = in.c0;
  (*s).normal = normalize((*s).normal - vec3f(water.x, 0.0, water.y));
  // Broken foam lines roll towards decreasing distance, fading into the beach.
  let shallows = smoothstep(0.0, 4.0, water.w) * (1.0 - smoothstep(9.0, 54.0, water.w));
  let surf = sin(water.w * 0.26 + g.cam_pos.w * 2.35 + water.z + in.c1.y);
  let broken = smoothstep(-0.55, 0.75, water.z + in.c1.y * 0.35);
  let foam = smoothstep(0.81, 1.0, surf) * shallows * (0.055 + 0.31 * broken);
  let crest = smoothstep(0.66, 0.97, in.c1.x) * smoothstep(6.0, 40.0, water.w)
    * smoothstep(-0.45, 0.62, in.c1.z + 0.28 * in.c1.y);
  let colour = mix((*s).base.rgb, vec3f(0.36, 0.83, 1.0), foam + 0.09 * crest * broken);
  (*s).emissive += vec3f(0.015, 0.06, 0.1) * (foam + 0.34 * crest * broken);
  (*s).base = vec4f(colour, (*s).base.a);
  return true;
}
`,
});

export const warTableSea: RustLook = { shader: sea, numbers() {}, static: true };
