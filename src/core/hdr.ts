// HDR output: on a display in HDR mode, the frame's highlights (effects, glows, the sun's glints) go brighter than the
// screen's white, while everything under them shows as it does on an SDR screen. The engine's canvas is made in
// extended range as the engine starts (Bulwark's `Engine::create`, a float16 canvas configured `toneMapping:
// extended`), when HDR is wanted then (`initHdr`): a canvas is configured once, so HDR wanted later shows after a
// reload (`reload`). On it the grade draws in HDR or not frame by frame (Bulwark's post.wgsl `in_hdr`, told by the
// frame's look, engine/frameLook.ts): set off, or kept off by the quality level, it draws the SDR frame there, which
// an extended canvas shows as an SDR one would.
//
// The levels are the player's, as shares of the screen's white for SDR content (the OS's, which no page can read in
// nits): `paper`, how bright the frame's white is, and `peak`, how far its highlights may go.
import { readCookie, writeCookie } from './cookies';

/** Auto: HDR on whenever the display is in HDR mode. */
export type HdrMode = 'auto' | 'off';
export interface HdrSettings {
  mode: HdrMode;
  /** the frame's white, a share of the screen's white for SDR content */
  paper: number;
  /** the brightest highlight, a share of the screen's white for SDR content */
  peak: number;
}
/** What HDR is doing: on, set off, no HDR display, a browser that can't, starting, wanted after a reload, or kept
 *  off by the quality level. */
export type HdrStatus = 'on' | 'off' | 'sdr-display' | 'unsupported' | 'starting' | 'reload' | 'quality';

const COOKIE = 'last-stand-hdr';
const DEFAULTS: HdrSettings = { mode: 'auto', paper: 1, peak: 3 };
/** the sliders' ends */
export const PAPER_RANGE = [0.4, 1.6] as const;
export const PEAK_RANGE = [1.2, 8] as const;
/** a display in HDR mode, as the browser sees it (it changes as the window moves to another monitor) */
const HDR_DISPLAY = '(dynamic-range: high)';
/** `?hdr=1` draws in HDR on any display (to check the path on an SDR one), `?hdr=0` never */
const FORCED = typeof location === 'undefined' ? null : /[?&]hdr=([01])/.exec(location.search)?.[1] ?? null;

let settings: HdrSettings = { ...DEFAULTS };
/** whether the engine's canvas was made in extended range (null: not made yet) */
let extended: boolean | null = null;
/** HDR was asked for as the engine started and the browser couldn't make the canvas so */
let unsupported = false;
/** the lab's override of the display (null: the display's own) */
let forced: boolean | null = FORCED === null ? null : FORCED === '1';
let displayHdr = false;
/** whether the quality level lets HDR show (`QualityPreset.hdr`): Low doesn't */
let allowed = true;
const listeners: (() => void)[] = [];

const clamp = (value: number, [least, most]: readonly [number, number]): number => Math.min(most, Math.max(least, value));

/** The settings from their cookie (`auto,1,3`), the defaults for what's missing. */
function readSettings(): HdrSettings {
  const [mode, paper, peak] = (readCookie(COOKIE) ?? '').split(',');
  return {
    mode: mode === 'off' ? 'off' : 'auto',
    paper: Number.isFinite(Number(paper)) && paper ? clamp(Number(paper), PAPER_RANGE) : DEFAULTS.paper,
    peak: Number.isFinite(Number(peak)) && peak ? clamp(Number(peak), PEAK_RANGE) : DEFAULTS.peak,
  };
}

/** Whether HDR is wanted now: the setting, the display (or the lab's override). */
function wanted(): boolean {
  if (forced !== null) return forced;
  return settings.mode === 'auto' && displayHdr && allowed;
}

function changed(): void {
  for (const listener of listeners) listener();
}

/**
 * Whether the quality level lets HDR show (Low doesn't): its float16 canvas costs at the screen's own pixels, and on
 * WebGL's way out (a float16 drawing buffer copied onto an HDR canvas every frame) that was 26 ms of a 38 ms frame on
 * a laptop's integrated GPU with a 4K panel (trace BN6P-FN12). Kept off live, the grade draws the SDR frame; the
 * canvas stays as made till a reload. The lab's override still holds.
 */
export function setHdrAllowed(on: boolean): void {
  if (allowed === on) return;
  allowed = on;
  changed();
}

/** Reads the settings and the display for the engine, about to be made: whether its canvas is to be made in
 *  extended range. Watches the display for the settings' note. `qualityAllows`: whether the level the boot starts at
 *  lets HDR show (`setHdrAllowed`), as the engine is made before the level is put to use: made in HDR whatever the
 *  level, a phone's Very low drew a float16 canvas at its screen's 3120x1440 (trace GSB0-GKVW). */
export function initHdr(qualityAllows: boolean): boolean {
  allowed = qualityAllows;
  settings = readSettings();
  const query = matchMedia(HDR_DISPLAY);
  displayHdr = query.matches;
  query.addEventListener('change', () => {
    displayHdr = query.matches;
    changed();
  });
  return wanted();
}

/** The engine's canvas as made: in extended range or not. Asked for and not made, this browser can't. */
export function hdrCanvasMade(made: boolean): void {
  if (wanted() && !made) unsupported = true;
  extended = made;
  changed();
}

/** Whether the frame is drawn and shown in HDR now. */
export const hdrActive = (): boolean => extended === true && wanted();

/** The levels the grade draws at: the paper white and the peak (both 1 in SDR). */
export function hdrLevels(): { paper: number; peak: number } {
  if (!hdrActive()) return { paper: 1, peak: 1 };
  return { paper: settings.paper, peak: Math.max(settings.peak, settings.paper) };
}

/** What HDR is doing, for the settings. */
export function hdrStatus(): HdrStatus {
  if (hdrActive()) return 'on';
  if (forced === null && settings.mode === 'auto' && displayHdr && !allowed) return 'quality';
  if (!wanted()) return forced === null && settings.mode === 'auto' ? 'sdr-display' : 'off';
  if (unsupported) return 'unsupported';
  return extended === false ? 'reload' : 'starting';
}

export const hdrSettings = (): HdrSettings => ({ ...settings });

/** Changes the settings (kept in their cookie) and applies them. */
export function setHdrSettings(change: Partial<HdrSettings>): void {
  settings = {
    mode: change.mode ?? settings.mode,
    paper: clamp(change.paper ?? settings.paper, PAPER_RANGE),
    peak: clamp(change.peak ?? settings.peak, PEAK_RANGE),
  };
  writeCookie(COOKIE, `${settings.mode},${settings.paper},${settings.peak}`);
  changed();
}

/** Calls `listener` whenever HDR goes on or off. */
export function onHdrChange(listener: () => void): void {
  listeners.push(listener);
}

/**
 * The lab's: HDR on (`true`) or off on any display, or back to the display's own (`null`). On shows only on a canvas
 * made in extended range: a page booted with `?hdr=1` (`lab light --hdr`).
 */
export async function forceHdr(on: boolean | null): Promise<void> {
  forced = on;
  changed();
}
