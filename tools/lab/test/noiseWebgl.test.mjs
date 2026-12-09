// WebGL2 noise table WGSL rewrite (src/engine/looks/noiseTable.ts): GLSL ES 3.00 lacks `textureGather`, so module-load
// `noiseWgsl` output must rewrite cleanly to four wrapped `textureLoad` reads matching `noiseWgsl(..., true)`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noiseWgsl, noiseWgslForWebgl } from '../../../src/engine/looks/noiseTable.ts';

test('noiseWgslForWebgl replaces every textureGather in noiseWgsl output with textureLoad', () => {
  const webgpu = noiseWgsl('ground_noise', 't_extra0');
  const directWebgl = noiseWgsl('ground_noise', 't_extra0', true);
  const rewritten = noiseWgslForWebgl(webgpu);

  assert.match(webgpu, /textureGather\(/);
  assert.doesNotMatch(rewritten, /textureGather\(/);
  assert.match(rewritten, /textureLoad\(t_extra0,/);
  assert.equal(rewritten, directWebgl);
});

test('noiseWgslForWebgl leaves unrelated shader hooks untouched', () => {
  const plain = 'fn surface_hook(s: ptr<function, Surface>) -> bool { return true; }';
  assert.equal(noiseWgslForWebgl(plain), plain);
});
