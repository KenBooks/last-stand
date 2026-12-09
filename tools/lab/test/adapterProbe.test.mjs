// WebGPU adapter fallback and no-adapter diagnostics (src/engine/adapterProbe.ts): retries non-fallback core
// requests when high-performance returns null, ignores software fallback adapters during retry, and records
// compatibility, fallback and WebGL GPU info when no core adapter exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withAdapterFallback } from '../../../src/engine/adapterProbe.ts';

test('returns the requested adapter directly when high-performance succeeds and restores requestAdapter', async () => {
  const hw = { info: { vendor: 'qualcomm', device: 'adreno' } };
  const calls = [];
  const original = async (options) => {
    calls.push(options);
    return hw;
  };
  const gpu = { requestAdapter: original };
  let fallback = '';
  let noAdapter = '';
  const got = await withAdapterFallback(
    () => gpu.requestAdapter({ powerPreference: 'high-performance' }),
    {
      gpu,
      isSecureContext: true,
      webglRenderer: () => 'should not be called',
      onFallback: (choice) => { fallback = choice; },
      onNoAdapter: (summary) => { noAdapter = summary; },
    },
  );
  assert.equal(got, hw);
  assert.equal(calls.length, 1);
  assert.equal(fallback, '');
  assert.equal(noAdapter, '');
  assert.equal(gpu.requestAdapter, original);
});

test('retries default request when high-performance returns null', async () => {
  const hw = { info: { vendor: 'arm', device: 'mali' } };
  const calls = [];
  const gpu = {
    requestAdapter: async (options) => {
      calls.push(options);
      return options?.powerPreference === 'high-performance' ? null : hw;
    },
  };
  let fallback = '';
  const got = await withAdapterFallback(
    () => gpu.requestAdapter({ powerPreference: 'high-performance' }),
    { gpu, onFallback: (choice) => { fallback = choice; } },
  );
  assert.equal(got, hw);
  assert.equal(calls.length, 2);
  assert.equal(calls[1], undefined);
  assert.equal(fallback, 'default (no powerPreference)');
});

test('skips software fallback on default retry and uses hardware low-power adapter', async () => {
  const sw = { isFallbackAdapter: true, info: { vendor: 'google', device: 'swiftshader' } };
  const lowHw = { info: { vendor: 'qualcomm', device: 'adreno 619' } };
  const gpu = {
    requestAdapter: async (options) => {
      if (options?.powerPreference === 'high-performance') return null;
      if (!options) return sw;
      if (options.powerPreference === 'low-power') return lowHw;
      return null;
    },
  };
  let fallback = '';
  const got = await withAdapterFallback(
    () => gpu.requestAdapter({ powerPreference: 'high-performance' }),
    { gpu, onFallback: (choice) => { fallback = choice; } },
  );
  assert.equal(got, lowHw);
  assert.equal(fallback, 'low-power');
});

test('probes compatibility, fallback and WebGL renderer when no core hardware adapter exists', async () => {
  const original = async (options) => {
    if (options?.featureLevel === 'compatibility') {
      return {
        info: { vendor: 'arm', architecture: 'valhall', device: 'mali-g57' },
        limits: {
          maxStorageBuffersInVertexStage: 0,
          maxStorageBuffersPerShaderStage: 4,
          maxTextureDimension2D: 4096,
          maxColorAttachments: 4,
        },
      };
    }
    if (options?.forceFallbackAdapter) {
      return { isFallbackAdapter: true, info: { vendor: 'google', description: 'SwiftShader' } };
    }
    return null;
  };
  const gpu = { requestAdapter: original };
  let diag = '';
  const got = await withAdapterFallback(
    () => gpu.requestAdapter({ powerPreference: 'high-performance' }),
    {
      gpu,
      isSecureContext: true,
      webglRenderer: () => 'ARM / Mali-G57 MC2',
      onNoAdapter: (summary) => { diag = summary; },
    },
  );
  assert.equal(got, null);
  assert.equal(gpu.requestAdapter, original);
  assert.match(diag, /no WebGPU adapter/);
  assert.match(diag, /asked high-performance/);
  assert.match(diag, /secureContext yes/);
  assert.match(diag, /compatibility arm valhall mali-g57, vStorage=0 storage=4 tex2d=4096 colors=4/);
  assert.match(diag, /fallback google SwiftShader, fallback/);
  assert.match(diag, /webgl ARM \/ Mali-G57 MC2/);
});

test('reports missing navigator.gpu with secureContext and WebGL renderer', async () => {
  let diag = '';
  await assert.rejects(
    withAdapterFallback(
      async () => { throw new Error('webgpu found no adapters'); },
      {
        gpu: null,
        isSecureContext: false,
        webglRenderer: () => 'Qualcomm / Adreno (TM) 610',
        onNoAdapter: (summary) => { diag = summary; },
      },
    ),
    /webgpu found no adapters/,
  );
  assert.match(diag, /navigator\.gpu missing/);
  assert.match(diag, /secureContext no/);
  assert.match(diag, /webgl Qualcomm \/ Adreno \(TM\) 610/);
});
