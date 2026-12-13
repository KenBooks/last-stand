// The bottom bar's own work in a frame (`lab barshow`): the changes its tick sent the engine (a panel made, a style,
// a look, a picture asked for) and how long the tick took, and the pictures painted for panels of its own, by name.
// A frame that shows the bar anew paints and sends for whatever else comes with it (the bag's own panels, every text
// of the HUD at a window's new size), so a frame's whole count says little of the bar: this is its share, counted.
import * as bottomBar from '../../../src/ui/bottomBar';
import { frameTicks, kitSent } from '../../../src/ui/kit/kitCounts';
import { Panel } from '../../../src/ui/kit/panel';
import { Label } from '../../../src/ui/overlay/layer';

/** The bar's work: the changes its tick sent, the tick's time by the browser's clock (ms), and its pictures painted. */
export interface BarWork { sent: number; tickMs: number; paintMs: number; painted: string[] }

/** No work. */
export const noBarWork = (): BarWork => ({ sent: 0, tickMs: 0, paintMs: 0, painted: [] });

/** `more` added to `sum`. */
export function addBarWork(sum: BarWork, more: BarWork): void {
  sum.sent += more.sent;
  sum.tickMs += more.tickMs;
  sum.paintMs += more.paintMs;
  sum.painted.push(...more.painted);
}

/** What the bar's module gives a measure of its work (a commit before it did has neither: `--ab`). */
interface BarHooks { barTick?: () => void; barRoot?: () => Panel | null }

const hooks: BarHooks = bottomBar;
const realNow = (): number => window.__labClock.realNow();

/** Whether `--ab`'s other commit says its bar's tick and root, so its work can be counted. */
export const barWorkKnown = (): boolean => !!hooks.barTick && !!hooks.barRoot;

/** Whether the bar is made with nothing of it waiting to be painted (in sight or out of it). */
export function barPainted(): boolean {
  const root = hooks.barRoot?.() ?? null;
  return !!root && !root.waitsPaint;
}

/** `from` swapped for `to` among the kit's ticks, each keeping its turn. */
function swapTick(from: () => void, to: () => void): void {
  const ticks = frameTicks() as Set<() => void>;
  const order = [...ticks];
  ticks.clear();
  for (const tick of order) ticks.add(tick === from ? to : tick);
}

/** Whether `panel` is the bar's root or inside it. */
function ofBar(panel: Panel | null): boolean {
  const root = hooks.barRoot?.() ?? null;
  for (let at = panel; root && at; at = at.parent) {
    if (at === root) return true;
  }
  return false;
}

/** A panel's refresh, which paints its text or picture (private to the kit: reached here to say whose a paint is). */
interface Refreshes { refresh: (...asked: unknown[]) => void }

/** The bar's work while `run` runs: its tick and the panels' paints are wrapped for that long, and put back. */
export async function barWorkIn(run: () => Promise<void>): Promise<BarWork> {
  const work = noBarWork();
  const tick = hooks.barTick;
  if (!tick) {
    await run();
    return work;
  }
  const timedTick = (): void => {
    const sentBefore = kitSent();
    const began = realNow();
    tick();
    work.tickMs += realNow() - began;
    work.sent += kitSent() - sentBefore;
  };
  const panels = Panel.prototype as unknown as Refreshes;
  const refresh = panels.refresh;
  const paint = Label.prototype.paint;
  let refreshed: Panel | null = null;
  panels.refresh = function watchedRefresh(this: Panel, ...asked: unknown[]): void {
    refreshed = this;
    refresh.apply(this, asked);
    refreshed = null;
  };
  Label.prototype.paint = function ownedPaint(this: Label, ratio: number): void {
    if (!ofBar(refreshed) || this.size.w <= 0) return paint.call(this, ratio);
    work.painted.push(refreshed?.said ?? '');
    const began = realNow();
    paint.call(this, ratio);
    work.paintMs += realNow() - began;
  };
  swapTick(tick, timedTick);
  try {
    await run();
  } finally {
    swapTick(timedTick, tick);
    panels.refresh = refresh;
    Label.prototype.paint = paint;
  }
  return work;
}

/** `run` with the bar's tick taken out: the bar stands as it stood, and a frame makes, lays out and paints nothing
 *  of it (`barShare.ts`: what a frame costs without the bar's following). */
export async function barFrozenIn(run: () => Promise<void>): Promise<void> {
  const tick = hooks.barTick;
  const frozen = (): void => {};
  if (tick) swapTick(tick, frozen);
  try {
    await run();
  } finally {
    if (tick) swapTick(frozen, tick);
  }
}

/** how many of the painted pictures' names a line says */
const NAMED_MOST = 6;

/** `work` in words, its counts alone (the same every run): "its tick sent 14 changes, 2 of its pictures painted
 *  (fill, sculpt-metalL@3)". */
export function barWorkSaid(work: BarWork): string {
  const names = work.painted.slice(0, NAMED_MOST).join(', ');
  const more = work.painted.length > NAMED_MOST ? ', ...' : '';
  const painted = work.painted.length ? ` (${names}${more})` : '';
  return `its tick sent ${work.sent} changes, ${work.painted.length} of its pictures painted${painted}`;
}
