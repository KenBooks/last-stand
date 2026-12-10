// What draws the game: our Rust engine (`src/engine`, Bulwark), on WebGPU by default, with a lazy-loaded WebGL2
// fallback when WebGPU is unavailable or when explicitly chosen for testing on a device that supports both.
import { readCookie, removeCookie, writeCookie } from './cookies.ts';

export type RendererBackend = 'webgpu' | 'webgl2';

/** Persisted backend preference for testing on devices that support both WebGPU and WebGL2 (absent: WebGPU). */
export const RENDERER_COOKIE = 'last-stand-renderer';

/** Whether this browser offers WebGPU at all (an adapter may still refuse: the engine's boot says). */
export function hasWebGpu(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && !!navigator.gpu;
}

let webgl2Supported: boolean | null = null;

/** Whether this browser can create a WebGL2 context (cached after the first check). */
export function hasWebGl2(): boolean {
  if (webgl2Supported !== null) return webgl2Supported;
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const gl = canvas.getContext('webgl2');
  webgl2Supported = !!gl;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return webgl2Supported;
}

/** Renderer explicitly requested in the query string (`?renderer=webgl2` or `?renderer=webgpu`), if any. */
export function queryRendererChoice(search = typeof location !== 'undefined' ? location.search : ''): RendererBackend | null {
  const param = new URLSearchParams(search).get('renderer');
  if (param === 'webgl2' || param === 'webgpu') return param;
  return null;
}

/** The persisted renderer choice from cookies, defaulting to `'webgpu'`. */
export function savedRendererChoice(): RendererBackend {
  if (typeof document === 'undefined') return 'webgpu';
  return readCookie(RENDERER_COOKIE) === 'webgl2' ? 'webgl2' : 'webgpu';
}

/** The renderer this boot should prefer: query string override first, then persisted cookie, defaulting to `'webgpu'`. */
export function keptRendererChoice(search = typeof location !== 'undefined' ? location.search : ''): RendererBackend {
  return queryRendererChoice(search) ?? savedRendererChoice();
}

/** Persists the preferred renderer for subsequent reloads (`'webgpu'` clears the cookie back to the default). */
export function setRendererChoice(choice: RendererBackend): void {
  if (choice === 'webgl2') writeCookie(RENDERER_COOKIE, 'webgl2');
  else removeCookie(RENDERER_COOKIE);
}
