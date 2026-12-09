// Renderer backend selection preference (src/core/rendererChoice.ts): defaults to WebGPU, respects persisted
// cookie choice, and lets `?renderer=` override the cookie for direct URL testing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  keptRendererChoice, queryRendererChoice, RENDERER_COOKIE, savedRendererChoice, setRendererChoice,
} from '../../../src/core/rendererChoice.ts';

function withMockCookie(fn) {
  const store = new Map();
  const prev = globalThis.document;
  globalThis.document = {
    get cookie() {
      return [...store.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(line) {
      const [pair, ...attrs] = String(line).split(';');
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      const maxAge = attrs.find((a) => a.trim().toLowerCase().startsWith('max-age='));
      if (maxAge && Number(maxAge.split('=')[1]) <= 0) store.delete(name);
      else store.set(name, value);
    },
  };
  try {
    fn(store);
  } finally {
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
  }
}

test('defaults to webgpu when no cookie or query string is set', () => {
  withMockCookie(() => {
    assert.equal(savedRendererChoice(), 'webgpu');
    assert.equal(keptRendererChoice(''), 'webgpu');
    assert.equal(queryRendererChoice(''), null);
  });
});

test('persists webgl2 choice in cookie and clears cookie back to default for webgpu', () => {
  withMockCookie((store) => {
    setRendererChoice('webgl2');
    assert.equal(store.get(RENDERER_COOKIE), 'webgl2');
    assert.equal(savedRendererChoice(), 'webgl2');
    assert.equal(keptRendererChoice(''), 'webgl2');

    setRendererChoice('webgpu');
    assert.equal(store.has(RENDERER_COOKIE), false);
    assert.equal(savedRendererChoice(), 'webgpu');
    assert.equal(keptRendererChoice(''), 'webgpu');
  });
});

test('query string overrides persisted cookie in both directions', () => {
  withMockCookie(() => {
    setRendererChoice('webgl2');
    assert.equal(keptRendererChoice('?renderer=webgpu'), 'webgpu');
    setRendererChoice('webgpu');
    assert.equal(keptRendererChoice('?renderer=webgl2'), 'webgl2');
    assert.equal(queryRendererChoice('?renderer=other'), null);
  });
});
