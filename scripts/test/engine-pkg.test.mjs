// Dual-package Bulwark build stamp checks (scripts/engine-pkg.mjs): both WebGPU (`pkg/`) and WebGL2 (`pkg-webgl/`)
// must carry a full 40-char Bulwark commit id and update their stamp whenever their generated files change.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  changeProblems, PKG, PKG_WEBGL, STAMP, STAMP_WEBGL, stampProblems, WEBGL_GLUE, webglPackageProblems,
} from '../engine-pkg.mjs';

const VALID_ID = '0123456789abcdef0123456789abcdef01234567';

test('valid 40-hex commit ids pass for both pkg and pkg-webgl stamps', () => {
  assert.deepEqual(stampProblems(`${VALID_ID}\n`, STAMP), []);
  assert.deepEqual(stampProblems(`${VALID_ID}\n`, STAMP_WEBGL), []);
  assert.equal(stampProblems('short', STAMP_WEBGL).length, 1);
});

test('changing pkg-webgl artifacts without updating pkg-webgl/BUILT_FROM fails', () => {
  const problems = changeProblems([`${PKG_WEBGL}bulwark-webgl_bg.wasm`]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /src\/engine\/pkg-webgl\/BUILT_FROM/);
});

test('changing both pkg and pkg-webgl with both stamps updated passes', () => {
  const problems = changeProblems([
    `${PKG}bulwark_bg.wasm`,
    STAMP,
    `${PKG_WEBGL}bulwark-webgl_bg.wasm`,
    STAMP_WEBGL,
  ]);
  assert.deepEqual(problems, []);
});

test('webgl glue containing WebGPU requestAdapter fails', () => {
  assert.deepEqual(webglPackageProblems('export function init() { return gl.createBuffer(); }'), []);
  const problems = webglPackageProblems('navigator.gpu.requestAdapter()');
  assert.equal(problems.length, 1);
  assert.match(problems[0], new RegExp(WEBGL_GLUE.replaceAll('/', '\\/')));
});
