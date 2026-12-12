// WebGL2's backend checks LINK_STATUS immediately after linkProgram. Suspend just that
// WebAssembly call during the exclusive warm-up, so the loading screen can keep painting.
// The real status and log are still checked by wgpu, including on failure or context loss.
import type { Engine, InitOutput } from './pkg/bulwark';

type Link = (gl: WebGL2RenderingContext, program: WebGLProgram) => void;
type Ready = (pointer: number, ...args: number[]) => void;
const jspi = WebAssembly as typeof WebAssembly & {
  Suspending?: new (link: Link) => WebAssembly.ImportValue;
  promising?: (work: Ready) => (...args: number[]) => Promise<void>;
};

let available = false;
// A Suspending import requires a promising entry even when the callback returns immediately.
// Select it inside Wasm, since going through a JS frame here would also prevent suspension.
// Both imports have linkProgram's signature (externref, externref) -> void. Equivalent WAT:
// (module (import "" "s" (func $sync (param externref externref)))
//         (import "" "a" (func $async (param externref externref)))
//         (import "" "b" (global $boot (mut i32)))
//         (func (export "link") (param externref externref)
//           global.get $boot if local.get 0 local.get 1 call $async
//                            else local.get 0 local.get 1 call $sync end))
const boot = new WebAssembly.Global({ value: 'i32', mutable: true }, 0);
function dispatcher(): WebAssembly.Module {
  return new WebAssembly.Module(new Uint8Array([
    0, 97, 115, 109, 1, 0, 0, 0,
    1, 6, 1, 96, 2, 111, 111, 0,
    2, 17, 3, 0, 1, 115, 0, 0, 0, 1, 97, 0, 0, 0, 1, 98, 3, 127, 1,
    3, 2, 1, 0,
    7, 8, 1, 4, 108, 105, 110, 107, 0, 2,
    10, 22, 1, 20, 0, 35, 0, 4, 64, 32, 0, 32, 1, 16, 1, 5, 32, 0, 32, 1, 16, 0, 11, 11,
  ]));
}

let resized: (() => void) | undefined;

/** A resize can arrive while the suspended Rust method still borrows the engine. Apply only the latest size. */
export function resizeAfterLink(resize: () => void): void {
  if (boot.value) resized = resize;
  else resize();
}

/** Used only by the WebGL2 loader. Leave the generated package and all other modules' imports untouched. */
export function linkImports(imports: WebAssembly.Imports): WebAssembly.Imports {
  if (!jspi.Suspending || !jspi.promising) return imports;
  for (const group of Object.values(imports)) {
    for (const name of Object.keys(group)) {
      if (!name.startsWith('__wbg_linkProgram_')) continue;
      const link = group[name] as Link;
      const asyncLink = new jspi.Suspending((gl, program) => {
        link(gl, program);
        const parallel = gl.getExtension('KHR_parallel_shader_compile');
        if (parallel) return untilLinked(gl, program, parallel.COMPLETION_STATUS_KHR);
      });
      group[name] = new WebAssembly.Instance(dispatcher(), { '': { s: link, a: asyncLink, b: boot } }).exports.link;
      available = true;
    }
  }
  return imports;
}

async function untilLinked(gl: WebGL2RenderingContext, program: WebGLProgram, status: number): Promise<void> {
  // A timer also advances in a hidden tab. If the driver never reports completion, fall back
  // to the backend's normal blocking status check rather than hanging the loading screen.
  const end = performance.now() + 15000;
  while (!gl.isContextLost() && !gl.getProgramParameter(program, status) && performance.now() < end) {
    await new Promise<void>((resolve) => setTimeout(resolve, 8));
  }
}

export type BootRequest = (material: number, skinned: boolean, raw: boolean, layers?: boolean, sharp?: boolean) => Promise<void>;

/** Only used before concurrent warm-ups and rendering begin. The ready exports take the engine pointer
 * and scalar arguments only. Every call is awaited before touching the engine again. */
export function bootRequest(engine: Engine, wasm: InitOutput, canvas: HTMLCanvasElement): BootRequest | undefined {
  const pointer = (engine as Engine & { __wbg_ptr?: number }).__wbg_ptr;
  if (!pointer || !available || !jspi.promising || !canvas.getContext('webgl2')?.getExtension('KHR_parallel_shader_compile')) return;
  const ready = jspi.promising(wasm.engine_ready_material);
  const layer = jspi.promising(wasm.engine_ready_material_layers);
  const lettered = jspi.promising(wasm.engine_ready_material_sharp);
  return async (id, skinned, raw, layers, sharp) => {
    const skin = +skinned;
    boot.value = 1;
    try {
      await ready(pointer, id, skin, +raw);
      if (sharp) await lettered(pointer, id, skin);
      if (layers !== undefined) await layer(pointer, id, skin, +raw, +layers);
    } finally {
      boot.value = 0;
      const resize = resized;
      resized = undefined;
      resize?.();
    }
  };
}
