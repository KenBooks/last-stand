// `lab ui`'s performance overlay sizes (src/ui/perfHud.ts; the pause menu's Performance stats: Off | Mini | Full).
// `perfMini` shows the overlay whole, then presses Mini in the pause menu with the mouse, as a player does, and
// pictures it: only the frame rate and its graph may show, drawn, within the window and in a third of Full's room at
// the most, the press kept in the overlay's cookie and its button lit. Then Full and Off are pressed and held to the
// same, and the cookie of the builds before Mini ('1': shown) must read as Full. Its canary loses the cookie before
// it's read back, which must be caught unsaved.
import { boxOf, seenOf, type Lab } from './lab';
import { pauseTab, showPause } from '../../../src/ui/menus';
// (read through the module's namespace: `ui --ab` copies this page into commits from before Mini, where these names
// aren't exported, and a named import of one would stop every state of `ui` loading there, not this one alone)
import * as perfHud from '../../../src/ui/perfHud';
import type { PerfHudSize } from '../../../src/ui/perfHud';
import { drawnFor } from '../../../src/ui/kit/press';
import { readCookie, removeCookie, writeCookie } from '../../../src/core/cookies';

/** the cookie the overlay's size is kept in */
const PERF_HUD_COOKIE = 'last-stand-perf-hud';
const perfHudSize = (): PerfHudSize => perfHud.perfHudSize();
const setPerfHudSize = (size: PerfHudSize, persist: boolean): void => perfHud.setPerfHudSize(size, persist);
const keptPerfHudSize = (): PerfHudSize => perfHud.keptPerfHudSize();

/** What the state found besides its boxes: lines for its report, and its problems. */
export interface PerfSizeFound {
  lines: string[];
  problems: string[];
}

/** the second plant: the overlay's room cut to 70 px, which the graph must be found spilling out of */
export const PERF_GRAPH_CANARY = { name: 'spilled', what: "the overlay's room cut, its graph left outside it" };
/** how far a box may stand past what holds it, css px (the box's edges are rounded to whole device px) */
const FIT_SLACK = 1;
/** the problem the canary must raise */
export const PERF_SIZE_CANARY = { name: 'unsaved', what: 'the overlay\'s size set but never saved' };
/** frames run after a size is set, for the overlay to draw (it draws every 250 ms) */
const DRAW_FRAMES = 40;
/** the most of Full's area Mini may take */
const MINI_SHARE = 1 / 3;
/** what Mini shows, and what it must hide */
const MINI_SHOWN = ['.pf-head [data-p="fps"]', '.pf-graph'];
const MINI_HIDDEN = ['.pf-ms', '.pf-sub', 'dl', '.pf-gpu', '.pf-copy'];
/** the cookie of the builds before Mini, for an overlay that was shown */
const OLD_SHOWN = '1';

let fullArea = 0;
let loseCookie = false;

const overlay = (): HTMLElement => document.querySelector<HTMLElement>('#perf')!;
const areaOf = (box: DOMRect): number => box.width * box.height;

/** `size`'s button pressed in the pause menu's Performance tab with the mouse, the menu closed again and the overlay
 *  drawn: whether the button was lit. */
async function press(lab: Lab, size: PerfHudSize): Promise<boolean> {
  showPause(true);
  pauseTab('performance');
  const button = document.querySelector<HTMLElement>(`#opt-perf [data-perf="${size}"]`);
  if (!button?.checkVisibility()) {
    showPause(false);
    return false;
  }
  await lab.clickOn(button);
  const lit = button.classList.contains('active');
  showPause(false);
  await lab.step(DRAW_FRAMES);
  return lit;
}

/** The overlay shown whole and measured, then Mini pressed in the pause menu. With the canary, its cookie is lost. */
export async function openPerfMini(lab: Lab, canary: boolean): Promise<void> {
  loseCookie = canary;
  setPerfHudSize('full', false);
  await lab.step(DRAW_FRAMES);
  fullArea = areaOf(boxOf(overlay()));
  await press(lab, 'mini');
  if (loseCookie) removeCookie(PERF_HUD_COOKIE);
}

/** The overlay put away, its cookie taken away as a first visit has none. */
export function closePerfMini(): void {
  setPerfHudSize('off', false);
  removeCookie(PERF_HUD_COOKIE);
}

/** The graph's boxes as drawn (css px of the window). */
function graphBoxes(): { root: DOMRect; graph: DOMRect; scale: DOMRect } | null {
  const page = document.querySelector('#perf');
  const root = page ? drawnFor(page) : null;
  const graph = page?.querySelector('.pf-graph');
  const drawnGraph = graph ? drawnFor(graph) : null;
  const label = drawnGraph?.inside[0];
  const at = (box: { x: number; y: number; w: number; h: number } | null | undefined): DOMRect | null =>
    box ? new DOMRect(box.x, box.y, box.w, box.h) : null;
  const [rootBox, graphBox, scaleBox] = [at(root?.rect()), at(drawnGraph?.rect()), at(label?.rect())];
  return rootBox && graphBox && scaleBox ? { root: rootBox, graph: graphBox, scale: scaleBox } : null;
}

/** Mini's graph and its scale label as drawn (#1183: at a window's 1.25 ratio the graph wrapped under the frame rate,
 *  outside the overlay's frame, a flat line at its edge with its "60" cut): the graph beside the frame rate, inside the
 *  overlay, and the label inside the graph. With `canary` the overlay's room is cut first (and given back). */
async function graphFit(lab: Lab, canary: boolean): Promise<PerfSizeFound> {
  const shown = overlay().querySelector('.pf-graph') ? drawnFor(overlay()) : null;
  if (canary) {
    // (the graph kept from shrinking to the room, as a graph that wraps under the frame rate isn't)
    drawnFor(overlay().querySelector('.pf-graph')!)?.style({ shrink: 0 });
    shown?.style({ maxWidth: 70 });
    await lab.step(2);
  }
  const boxes = graphBoxes();
  shown?.style({ maxWidth: undefined });
  if (canary) drawnFor(overlay().querySelector('.pf-graph')!)?.style({ shrink: 1 });
  if (!boxes) return { lines: [], problems: ["perfMini: Mini's graph or its scale label isn't drawn"] };
  const problems: string[] = [];
  const { root, graph, scale } = boxes;
  const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - FIT_SLACK
    && inner.top >= outer.top - FIT_SLACK && inner.right <= outer.right + FIT_SLACK
    && inner.bottom <= outer.bottom + FIT_SLACK;
  if (!within(graph, root)) {
    const where = `${at(graph)} in ${at(root)}`;
    problems.push(`perfMini: Mini's graph ${PERF_GRAPH_CANARY.name} out of the overlay (${where})`);
  }
  if (!within(scale, graph)) {
    problems.push(`perfMini: Mini's scale label is cut (${at(scale)} in the graph's ${at(graph)})`);
  }
  const line = `  Mini's graph ${at(graph)}, its scale label ${at(scale)}, the overlay ${at(root)}`;
  return { lines: [line], problems };
}

/** A box as "x,y WxH" (css px). */
const at = (box: DOMRect): string =>
  `${box.x.toFixed(1)},${box.y.toFixed(1)} ${box.width.toFixed(1)}x${box.height.toFixed(1)}`;

/** Mini as it shows: its parts, its room against Full's and the window, and its cookie. */
function miniShown(): PerfSizeFound {
  const problems: string[] = [];
  const panel = overlay();
  if (!seenOf(panel) || perfHudSize() !== 'mini') {
    return { lines: [], problems: [`perfMini: Mini pressed, the overlay is ${perfHudSize()}`] };
  }
  for (const selector of MINI_SHOWN) {
    const part = panel.querySelector(selector);
    if (!part || !seenOf(part)) problems.push(`perfMini: Mini shows no ${selector}`);
  }
  for (const selector of MINI_HIDDEN) {
    const part = panel.querySelector(selector);
    if (part && seenOf(part)) problems.push(`perfMini: Mini shows ${selector}`);
  }
  const rate = panel.querySelector('[data-p="fps"]')?.textContent ?? '';
  const drawn = (panel.querySelector('.pf-line')?.getAttribute('d') ?? '').length > 0;
  if (!/^\d/.test(rate)) problems.push(`perfMini: Mini's frame rate reads "${rate}"`);
  if (!drawn) problems.push('perfMini: Mini\'s graph has no line');
  const box = boxOf(panel);
  const outside = box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight;
  if (outside) problems.push('perfMini: Mini reaches past the window');
  const share = areaOf(box) / fullArea;
  if (!(share <= MINI_SHARE)) problems.push(`perfMini: Mini takes ${(share * 100).toFixed(0)}% of Full's room`);
  const kept = readCookie(PERF_HUD_COOKIE);
  if (kept !== 'mini') problems.push(`perfMini: Mini ${PERF_SIZE_CANARY.name} (the cookie: ${kept})`);
  const lines = [
    `  Mini pressed: ${Math.round(box.width)}x${Math.round(box.height)} css px, ${(share * 100).toFixed(0)}% of `
      + `Full's room, the frame rate ${rate}, the graph ${drawn ? 'drawn' : 'empty'}, kept ${kept}`,
  ];
  return { lines, problems };
}

/** `size` pressed after Mini: the overlay must take it, its button lit and its cookie saying so. */
async function pressed(lab: Lab, size: PerfHudSize): Promise<PerfSizeFound> {
  const problems: string[] = [];
  const lit = await press(lab, size);
  const shown = overlay().checkVisibility();
  const kept = readCookie(PERF_HUD_COOKIE);
  if (perfHudSize() !== size) problems.push(`perfMini: ${size} pressed, the overlay is ${perfHudSize()}`);
  const seen = shown ? 'shown' : 'hidden';
  if (shown !== (size !== 'off')) problems.push(`perfMini: ${size} pressed, the overlay is ${seen}`);
  if (overlay().classList.contains('mini')) problems.push(`perfMini: ${size} pressed, the overlay is still Mini's`);
  if (!lit) problems.push(`perfMini: ${size} pressed, its button isn't lit`);
  if (kept !== size) problems.push(`perfMini: ${size} pressed, the cookie kept ${kept}`);
  const line = `  ${size} pressed: the overlay ${seen}, its button ${lit ? 'lit' : 'unlit'}, kept ${kept}`;
  return { lines: [line], problems };
}

/** The cookie of the builds before Mini read as the size it meant. */
function oldCookieRead(): PerfSizeFound {
  writeCookie(PERF_HUD_COOKIE, OLD_SHOWN);
  const read = keptPerfHudSize();
  const problems = read === 'full' ? [] : [`perfMini: the old cookie "${OLD_SHOWN}" reads as ${read}`];
  return { lines: [`  the old cookie "${OLD_SHOWN}" (shown): read as ${read}`], problems };
}

/** Mini as pictured, then Full and Off pressed, and the old cookie read (`perfMini`). */
export async function perfMiniChecked(lab: Lab, canary: boolean): Promise<PerfSizeFound> {
  const found = [miniShown(), await graphFit(lab, canary)];
  found.push(await pressed(lab, 'full'), await pressed(lab, 'off'), oldCookieRead());
  return { lines: found.flatMap((each) => each.lines), problems: found.flatMap((each) => each.problems) };
}
