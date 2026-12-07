// A window dragged by its corner, as the owner drags it hard (#1236: "FPS drops to 30 if I resize aggressively,
// should not drop below 60 at any time on this machine"): the browser's real window put on a new size every frame
// (CDP's `Browser.setWindowBounds`, its outer size, as the operating system's drag sets it), so what the browser
// pays for a new size (its compositor's surface, the page's layout, the canvas's swap chain) is in the trace beside
// the game's own work. The lab's `resize --drag` emulates the size inside a window that stays put, which pays none of
// the browser's own part.
import { markPhase } from './page.mjs';

/** how often a new size is set (ms): about a frame of a 60 Hz drag, faster than any hand */
const SIZE_EVERY_MS = 16;
/** how far the drag goes from the window's own width: the narrowest's share of it, its height kept (from the owner:
 *  "cut 1/3 of width, quickly") */
const NARROWEST = 2 / 3;
/** how long one sweep from the full width to the narrowest and back takes (ms): a third of the width in a quarter
 *  of a second */
const SWEEP_MS = 500;
/** how many sweeps a drag is, one after another (from the owner: "cut 1/3 of width, then expand back, and do it 10
 *  times in a row") */
const SWEEPS = 10;
/** the share of a run's time standing before the drag; the rest, less the drag, stands after it */
const STILL_SHARE = 0.3;

/** The window's outer size at `progress` (0 to 1) through one sweep: its width down to `NARROWEST` and back, on a
 *  triangle, its height kept. */
function sizeAt(full, progress) {
  const fold = 1 - Math.abs(progress * 2 - 1);
  const share = 1 - fold * (1 - NARROWEST);
  return { width: Math.round(full.width * share), height: full.height };
}

/** Puts the window on a new size every `SIZE_EVERY_MS` for `ms`, sweeping it down and back; how many sizes it set. */
async function dragFor(page, cdp, windowId, full, ms) {
  const started = Date.now();
  let sizes = 0;
  while (Date.now() - started < ms) {
    const elapsed = Date.now() - started;
    const bounds = sizeAt(full, (elapsed % SWEEP_MS) / SWEEP_MS);
    await cdp.send('Browser.setWindowBounds', { windowId, bounds });
    sizes++;
    const next = started + sizes * SIZE_EVERY_MS;
    await page.waitForTimeout(Math.max(0, next - Date.now()));
  }
  await cdp.send('Browser.setWindowBounds', { windowId, bounds: full });
  return sizes;
}

/** Standing in the lobby, then the window dragged hard, a size a frame, then standing again: each phase's frames
 *  and work are the report's. Run it `--headed`, so the window is a real one on the screen. */
export async function drag(page, ms) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { windowId, bounds } = await cdp.send('Browser.getWindowForTarget');
    const full = { width: bounds.width, height: bounds.height };
    await page.evaluate(markPhase, 'still before');
    await page.waitForTimeout(ms * STILL_SHARE);
    await page.evaluate(markPhase, 'dragging');
    const dragMs = SWEEPS * SWEEP_MS;
    const sizes = await dragFor(page, cdp, windowId, full, dragMs);
    await page.evaluate(markPhase, 'still after');
    await page.waitForTimeout(Math.max(1000, ms * (1 - STILL_SHARE) - dragMs));
    return [`the window ${full.width}x${full.height} dragged to ${Math.round(NARROWEST * 100)}% of its width and back `
      + `${SWEEPS} times, ${SWEEP_MS} ms each: ${sizes} sizes in ${(dragMs / 1000).toFixed(1)} s`];
  } finally {
    await cdp.detach();
  }
}
