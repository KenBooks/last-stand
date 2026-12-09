// WebGPU adapter fallback and pre-device diagnostics: wgpu asks for a high-performance adapter alone and returns
// "webgpu found no adapters" when the browser answers null (a mid-range phone whose Vulkan driver is blocklisted or
// rejects the powerPreference hint). While Engine.create runs, this retries without powerPreference and with
// low-power (keeping hardware adapters alone), and when no core hardware adapter exists, probes compatibility mode,
// software fallback and WebGL's renderer string so the fault report names the exact GPU and what the browser exposes.

export interface AdapterInfo {
  vendor?: string;
  architecture?: string;
  device?: string;
  description?: string;
  isFallbackAdapter?: boolean;
}

export interface AdapterLike {
  info?: AdapterInfo;
  isFallbackAdapter?: boolean;
  limits?: Record<string, number>;
  features?: Iterable<string>;
}

export interface AdapterOptions {
  powerPreference?: 'low-power' | 'high-performance';
  forceFallbackAdapter?: boolean;
  featureLevel?: string;
}

export interface GpuLike {
  requestAdapter(options?: AdapterOptions): Promise<AdapterLike | null>;
}

export interface AdapterFallbackHooks {
  gpu?: GpuLike | null;
  isSecureContext?: boolean;
  webglRenderer?: () => string;
  onFallback?: (choice: string) => void;
  onNoAdapter?: (summary: string) => void;
}

const PROBE_LIMITS = [
  ['vStorage', 'maxStorageBuffersInVertexStage'],
  ['storage', 'maxStorageBuffersPerShaderStage'],
  ['tex2d', 'maxTextureDimension2D'],
  ['colors', 'maxColorAttachments'],
] as const;

/** Whether an adapter is a software fallback (either the top-level flag or `info.isFallbackAdapter`). */
function isFallback(adapter: AdapterLike): boolean {
  return Boolean(adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter);
}

/** One-line summary of a probed adapter's identity and key limits, for a no-adapter fault report. */
function describeAdapter(adapter: AdapterLike | null, includeLimits: boolean): string {
  if (!adapter) return 'none';
  const info = adapter.info ?? {};
  const name = [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' ').trim() || 'unnamed';
  const parts = [name];
  if (isFallback(adapter)) parts.push('fallback');
  if (includeLimits && adapter.limits) {
    const limits = PROBE_LIMITS
      .map(([short, key]) => (adapter.limits?.[key] !== undefined ? `${short}=${adapter.limits[key]}` : ''))
      .filter(Boolean)
      .join(' ');
    if (limits) parts.push(limits);
  }
  return parts.join(', ');
}

/** Reads the unmasked WebGL renderer string on a throwaway 1x1 canvas when WebGPU has no adapter. */
export function readWebglRenderer(): string {
  if (typeof document === 'undefined') return 'unavailable';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
  if (!gl) return 'none';
  try {
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return [vendor, renderer].filter(Boolean).join(' / ') || 'unknown';
  } catch {
    return 'error';
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

async function safeRequest(
  request: GpuLike['requestAdapter'],
  gpu: GpuLike,
  options?: AdapterOptions,
): Promise<{ adapter: AdapterLike | null; error?: string }> {
  try {
    return { adapter: await request.call(gpu, options) };
  } catch (error) {
    return { adapter: null, error: error instanceof Error ? error.message : String(error) };
  }
}

async function probeNoAdapter(
  request: GpuLike['requestAdapter'],
  gpu: GpuLike,
  asked: AdapterOptions | undefined,
  secure: boolean | undefined,
  webgl: () => string,
): Promise<string> {
  const compat = await safeRequest(request, gpu, { featureLevel: 'compatibility' });
  const fallback = await safeRequest(request, gpu, { forceFallbackAdapter: true });
  const compatText = compat.error ? `error(${compat.error})` : describeAdapter(compat.adapter, true);
  const fallbackText = fallback.error ? `error(${fallback.error})` : describeAdapter(fallback.adapter, false);
  const secureText = secure === undefined ? '?' : secure ? 'yes' : 'no';
  return `the device: no WebGPU adapter (asked ${asked?.powerPreference ?? 'default'}; secureContext ${secureText}; `
    + `compatibility ${compatText}; fallback ${fallbackText}; webgl ${webgl()})`;
}

/**
 * While `boot` runs (Bulwark's `Engine.create`), retries non-fallback adapter requests without `powerPreference`
 * and with `low-power` if `high-performance` returns null, and records GPU diagnostics if no core adapter is found.
 */
export async function withAdapterFallback<T>(boot: () => Promise<T>, hooks: AdapterFallbackHooks = {}): Promise<T> {
  const gpu = hooks.gpu !== undefined
    ? hooks.gpu
    : ((globalThis as unknown as { navigator?: { gpu?: GpuLike } }).navigator?.gpu ?? null);
  const secure = hooks.isSecureContext !== undefined
    ? hooks.isSecureContext
    : (globalThis as unknown as { isSecureContext?: boolean }).isSecureContext;
  const webgl = hooks.webglRenderer ?? readWebglRenderer;

  if (!gpu || typeof gpu.requestAdapter !== 'function') {
    const secureText = secure === undefined ? '?' : secure ? 'yes' : 'no';
    hooks.onNoAdapter?.(`the device: no WebGPU (navigator.gpu missing; secureContext ${secureText}; webgl ${webgl()})`);
    return boot();
  }

  const hadOwn = Object.prototype.hasOwnProperty.call(gpu, 'requestAdapter');
  const request = gpu.requestAdapter;
  gpu.requestAdapter = async function (this: GpuLike, options?: AdapterOptions): Promise<AdapterLike | null> {
    const first = await request.call(this, options);
    if (first) return first;
    if (options?.powerPreference) {
      const plain = await safeRequest(request, this);
      if (plain.adapter && !isFallback(plain.adapter)) {
        hooks.onFallback?.('default (no powerPreference)');
        return plain.adapter;
      }
      if (options.powerPreference !== 'low-power') {
        const low = await safeRequest(request, this, { powerPreference: 'low-power' });
        if (low.adapter && !isFallback(low.adapter)) {
          hooks.onFallback?.('low-power');
          return low.adapter;
        }
      }
    }
    const diag = await probeNoAdapter(request, this, options, secure, webgl);
    hooks.onNoAdapter?.(diag);
    return null;
  };

  try {
    return await boot();
  } finally {
    if (hadOwn) gpu.requestAdapter = request;
    else delete (gpu as { requestAdapter?: unknown }).requestAdapter;
  }
}
