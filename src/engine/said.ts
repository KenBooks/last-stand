// The engine's self-check: what failed while it loaded or drew, kept, shown to the player and offered as a report.
// A pipeline a device's GPU refuses draws nothing, and one drawn with made the whole frame invalid: a phone's
// village all black with every count of the frame as it should be, and what the GPU said only on a console the
// phone doesn't show (from the owner: "why are we guessing, add self diagnostics, if anything failed during load,
// show a report message and offer to click send"). Heard here: the device's own errors and its loss, a shader's
// compile messages, a pipeline's refusal (`pipelinesAside.ts`), what the engine logs as an error (its panics), and,
// whatever was or wasn't said, the frame itself drawn black (`watchFrame`: read back small, a few times after the
// load). `lab rustcheck` plants a failure in each and holds this to catching every one (tools/lab/page/rustFaults.ts).
// The first of each is kept with what the device is; a notice at the page's foot says so and sends them as a
// performance report (`perf/consent.ts` `sendFault`), which `lab trace` reads.

/** how many different faults are kept, how much of each, and how much of the first the notice shows */
const KEPT = 12;
const LONGEST = 3000;
const SHOWN = 160;

const faults: string[] = [];
/** what the device is, said once it's made: its adapter, and the limits a refusal may turn on */
let device = '';
/** the engine's device as it was made (its adapter, its features, its limits); '' before */
export const deviceSaid = (): string => device;
/** Records pre-device diagnostics (e.g. why no WebGPU adapter was found) when no device was made yet. */
export function noteDevice(summary: string): void {
  if (!device && summary) device = summary;
}
let notice: HTMLElement | null = null;
let line: HTMLElement | null = null;
let sendState: 'idle' | 'sending' | 'sent' = 'idle';

/** The faults so far, the first of each, oldest first. */
export const faultsSoFar = (): readonly string[] => faults;

/** A harness's: the faults forgotten and their notice put away, before its next plant. */
export function clearFaults(): void {
  faults.length = 0;
  blacks = 0;
  sendState = 'idle';
  notice?.remove();
  notice = line = null;
}

/** the engine's canvas, and how many checks in a row found it black */
let drawn: HTMLCanvasElement | null = null;
let blacks = 0;
/** the copy's size, the brightest a black pixel is (of 255), and the black checks in a row that are a fault */
const SMALL = [16, 9] as const;
const BLACK = 2;
const BLACK_CHECKS = 3;
/** the share of the copy's pixels black for the frame to be: the UI's panels are drawn over it on the same canvas
 *  (the bottom bar, the minimap, the objectives: under a fifth of a 16 by 9 copy's cells at any size) */
const BLACK_SHARE = 0.7;
/** the frames after the load the frame is checked at: three, a second apart at 60 frames a second */
const CHECKED_AT = [90, 150, 210];

/**
 * The frame just drawn checked for being black but for the UI's panels over it (`BLACK_SHARE`): `BLACK_CHECKS` in a
 * row are a fault. A GPU that refuses the frame says so on some devices and not on others; a black frame is black on
 * all of them. Its picture is taken in the task that drew it (the canvas's is gone after it), shrunk on the browser's
 * own time and read when it's ready: read back whole and shrunk on the page, each check held the page 190 ms at a
 * 2880 by 1800 canvas (`lab guide --profile`). Resolves once it's judged.
 */
export async function frameChecked(): Promise<void> {
  if (!drawn) return;
  const canvas = drawn;
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(canvas, { resizeWidth: SMALL[0], resizeHeight: SMALL[1], resizeQuality: 'low' });
  } catch {
    return;
  }
  const pixels = await pixelsOf(picture);
  if (!pixels) return;
  let black = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    if (Math.max(pixels[at], pixels[at + 1], pixels[at + 2]) <= BLACK) black++;
  }
  blacks = black >= BLACK_SHARE * SMALL[0] * SMALL[1] ? blacks + 1 : 0;
  const share = `${Math.round(100 * black / (SMALL[0] * SMALL[1]))}%`;
  if (blacks === BLACK_CHECKS) {
    fault('the frame is black', `${share} of ${canvas.width}x${canvas.height}, ${BLACK_CHECKS} checks in a row`);
  }
}

/** what of a WebGPU device the read back takes (the engine's device: `watchDevice`) */
interface Reader {
  createTexture(descriptor: object): { destroy(): void };
  createBuffer(descriptor: object): { mapAsync(mode: number): Promise<void>; getMappedRange(): ArrayBuffer; destroy(): void };
  createCommandEncoder(): { copyTextureToBuffer(from: object, to: object, size: number[]): void; finish(): object };
  queue: { copyExternalImageToTexture(from: object, to: object, size: number[]): void; submit(buffers: object[]): void };
}
/** the engine's device, the first watched (a harness plants faults on a second) */
let reader: Reader | null = null;
/** WebGPU's flags the read back uses (`GPUTextureUsage`, `GPUBufferUsage`, `GPUMapMode`) */
const TEXTURE_USE = { copySrc: 0x01, copyDst: 0x02, attachment: 0x10 };
const BUFFER_USE = { mapRead: 0x01, copyDst: 0x08 };
const MAP_READ = 0x01;
/** a row of the copy's bytes (`bytesPerRow` must be a multiple of 256) */
const ROW_BYTES = 256;

/**
 * `picture`'s pixels (it's closed after), or none where they can't be read. Copied on the GPU into a texture of the
 * engine's device and mapped as the GPU gets to it: drawn onto a canvas read on the CPU, the page waited for the GPU's
 * process in the frame's task, 42 ms each of the three checks with the CPU 4 times slower, and an `OffscreenCanvas`'s
 * `convertToBlob` waited as long (`npm run stalls -- --scenario lobby --cpu-slowdown 4 --js`).
 */
async function pixelsOf(picture: ImageBitmap): Promise<Uint8Array | null> {
  const gpu = reader;
  if (!gpu) {
    picture.close();
    return null;
  }
  const [width, height] = SMALL;
  let texture: { destroy(): void } | null = null;
  let buffer: ReturnType<Reader['createBuffer']> | null = null;
  try {
    const usage = TEXTURE_USE.copySrc | TEXTURE_USE.copyDst | TEXTURE_USE.attachment;
    texture = gpu.createTexture({ size: [width, height], format: 'rgba8unorm', usage });
    gpu.queue.copyExternalImageToTexture({ source: picture }, { texture }, [width, height]);
    buffer = gpu.createBuffer({ size: ROW_BYTES * height, usage: BUFFER_USE.mapRead | BUFFER_USE.copyDst });
    const encoder = gpu.createCommandEncoder();
    encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: ROW_BYTES }, [width, height]);
    gpu.queue.submit([encoder.finish()]);
    await buffer.mapAsync(MAP_READ);
    const rows = new Uint8Array(buffer.getMappedRange());
    const pixels = new Uint8Array(width * height * 4);
    for (let row = 0; row < height; row++) {
      pixels.set(rows.subarray(row * ROW_BYTES, row * ROW_BYTES + width * 4), row * width * 4);
    }
    return pixels;
  } catch {
    return null;
  } finally {
    picture.close();
    texture?.destroy();
    buffer?.destroy();
  }
}

/** whether a harness holds the frame's checks after the load (`holdFrameChecks`) */
let checksHeld = false;

/** For a harness (tools/lab): the frame's checks after the load held, as each reads the frame back from the GPU:
 *  on a page booted for a command they fell in its first measure, a frame of 33 ms on the lent 4080 laptop where
 *  its frames took 2 to 6 (`lab village --only heroesStandInPieces`). `lab rustcheck` checks frames itself. */
export function holdFrameChecks(held: boolean): void {
  checksHeld = held;
}

/** The engine's frame on `canvas` checked at its few frames after the load (`frame` counted from it). */
export function watchFrame(canvas: HTMLCanvasElement, frame: number): void {
  drawn = canvas;
  if (CHECKED_AT.includes(frame) && !checksHeld) void frameChecked();
}

/** A fault of `kind` kept, and the notice shown: `text` what was said of it. */
export function fault(kind: string, text: string): void {
  const said = `${kind}: ${text}`.slice(0, LONGEST);
  if (faults.length >= KEPT || faults.includes(said)) return;
  faults.push(said);
  show();
}

/** The report's lines: the device, then each fault. */
function report(): string[] {
  return [device || 'the device: not made', ...faults.map((said, at) => `${at + 1}. ${said}`)];
}

function button(label: string, pressed: () => void): HTMLButtonElement {
  const made = document.createElement('button');
  made.textContent = label;
  made.style.cssText = 'font:600 13px/1 system-ui,sans-serif;color:#fff;background:#7a2a20;border:1px solid #e08a7c;'
    + 'border-radius:6px;padding:10px 14px;min-height:40px;cursor:pointer;flex:none';
  made.addEventListener('click', pressed);
  return made;
}

type FaultDeliver = (lines: string[]) => Promise<{ code: string } | { error: string }>;

const defaultDeliver: FaultDeliver = async (lines) => {
  // (the sender loaded as it's asked for: imported here at the load, it made a cycle through the renderer)
  const { sendFault } = await import('../perf/consent');
  return sendFault(lines);
};

/** Sends the kept faults through `deliver`, recovering cleanly on failure instead of freezing on "Sending...". */
export async function sendReport(sender: HTMLButtonElement, deliver: FaultDeliver = defaultDeliver): Promise<void> {
  if (sendState === 'sending') return;
  sendState = 'sending';
  sender.disabled = true;
  sender.style.opacity = '0.55';
  sender.style.cursor = 'default';
  if (line) line.textContent = 'Sending the report...';
  try {
    const sent = await deliver(report());
    if ('code' in sent) {
      sendState = 'sent';
      if (line) line.textContent = `Report sent, thank you. Its code: ${sent.code}`;
      sender.remove();
      return;
    }
    sendState = 'idle';
    if (line) line.textContent = `The report couldn't be sent (${sent.error})`;
  } catch (error) {
    sendState = 'idle';
    if (line) line.textContent = `The report couldn't be sent (${error instanceof Error ? error.message : String(error)})`;
  } finally {
    if (sendState !== 'sent') {
      sender.disabled = false;
      sender.style.opacity = '';
      sender.style.cursor = '';
    }
  }
}

/** The notice at the page's foot: that the renderer failed, the first fault, Send report and a way to put it away. */
function show(): void {
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'rust-fault';
    notice.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;display:flex;gap:10px;'
      + 'align-items:center;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:rgba(40,6,4,0.94);'
      + 'border:1px solid #e08a7c;color:#ffd9d2;font:12px/1.35 system-ui,sans-serif;max-height:45vh;overflow:auto';
    line = document.createElement('div');
    line.style.cssText = 'flex:1 1 220px;min-width:0;overflow-wrap:anywhere';
    const sender = button('Send report', () => { void sendReport(sender); });
    const away = button('Dismiss', () => notice?.remove());
    notice.append(line, sender, away);
    document.body.append(notice);
  }
  if (line && sendState === 'idle') {
    line.textContent = `The renderer hit a problem on this device (${faults.length}): ${faults[0].slice(0, SHOWN)}`;
  }
}

interface Info { vendor?: string; architecture?: string; device?: string; description?: string }
interface Message { type: string; message: string; lineNum: number }
interface Module { getCompilationInfo?: () => Promise<{ messages: Message[] }> }
interface Watched {
  addEventListener(type: string, heard: (event: { error?: { message?: string; constructor?: { name?: string } } }) => void): void;
  lost: Promise<{ reason?: string; message?: string }>;
  limits: Record<string, number>;
  features: Iterable<string>;
  adapterInfo?: Info;
  createShaderModule(descriptor: { label?: string; code?: string }): Module;
}

/** the code of each shader that draws the depth first, by its label: a refused one is tried again a part at a time (`depthProbe.ts`) */
const codes = new Map<string, string>();
export const shaderCode = (label: string): string | undefined => codes.get(label);

/** the limits a pipeline or a pass may be refused by, said with the device */
const LIMITS = ['maxTextureDimension2D', 'maxTextureDimension3D', 'maxTextureArrayLayers', 'maxBindingsPerBindGroup',
  'maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage', 'maxStorageBuffersPerShaderStage',
  'maxUniformBufferBindingSize', 'maxInterStageShaderVariables', 'maxColorAttachmentBytesPerSample'];

/** The engine's device heard from here on: its errors, its loss, each shader's compile errors. `info` its adapter's. */
export function watchDevice(gpu: object, info: Info | undefined): void {
  const watched = gpu as Watched;
  reader ??= gpu as Reader;
  const adapter = info ?? watched.adapterInfo ?? {};
  const limits = LIMITS.map((name) => `${name} ${watched.limits?.[name]}`).join(', ');
  device = `the device: ${adapter.vendor ?? '?'} ${adapter.architecture ?? ''} ${adapter.device ?? ''} `
    + `${adapter.description ?? ''} | features: ${[...watched.features].join(' ') || 'none'} | ${limits}`;
  watched.addEventListener('uncapturederror', (event) => {
    fault(`the GPU (${event.error?.constructor?.name ?? 'error'})`, event.error?.message ?? 'said nothing');
  });
  void watched.lost.then((lost) => fault('the device was lost', `${lost.reason ?? ''} ${lost.message ?? ''}`));
  const make = watched.createShaderModule;
  watched.createShaderModule = (descriptor) => {
    const module = make.call(watched, descriptor);
    if (descriptor.code?.includes('fn fs_depth(')) codes.set(descriptor.label ?? '', descriptor.code);
    void module.getCompilationInfo?.().then((compiled) => {
      const errors = compiled.messages.filter((message) => message.type === 'error');
      if (errors.length) {
        const first = errors.slice(0, 3).map((message) => `line ${message.lineNum}: ${message.message}`).join(' | ');
        fault(`the shader "${descriptor.label ?? ''}" didn't compile`, first);
      }
    });
    return module;
  };
}

/** From here on, what's logged as an error on the console is a fault (the engine's panics, wgpu's own reports). Once. */
export function keepWhatsSaid(): void {
  const consoleError = console.error;
  console.error = (...parts: unknown[]) => {
    consoleError(...parts);
    fault('said', parts.map(String).join(' '));
  };
}
