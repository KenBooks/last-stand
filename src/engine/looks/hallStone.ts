// Shade the hollow mortar and chips of the hall's ashlar from the same height
// field as its normals. Four neighbouring samples measure how enclosed a pit is.
import { rustShader, type RustLook } from '../custom';

const stone = rustShader({
  name: 'hall-stone',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let dx = dpdx(in.uv);
  let dy = dpdy(in.uv);
  if (g.shelter_lit.z > 1.5) { return true; }
  let u = vec2f(0.012, 0.0);
  let v = u.yx;
  let level = textureSampleGrad(t_orm, samp, in.uv, dx, dy).r;
  let around = textureSampleGrad(t_orm, samp, in.uv - u, dx, dy).r
    + textureSampleGrad(t_orm, samp, in.uv + u, dx, dy).r
    + textureSampleGrad(t_orm, samp, in.uv - v, dx, dy).r
    + textureSampleGrad(t_orm, samp, in.uv + v, dx, dy).r;
  let recess = smoothstep(0.02, 0.41, 0.25 * around - level);
  (*s).shade *= 1.0 - recess * 0.47;
  return true;
}
`,
});

export const hallStone: RustLook = {
  shader: stone, casts: true, static: true, numbersUsed: 0, numbers() {},
};
