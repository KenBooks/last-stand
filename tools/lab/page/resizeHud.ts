import { perfClock } from '../../../src/core/perfClock';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { drawnFor } from '../../../src/ui/kit/press';
import { atlasRepacks } from '../../../src/ui/overlay/layer';
import { perfHudSize, setPerfHud, setPerfHudSize } from '../../../src/ui/perfHud';
import type { Lab, Report, Screen } from './lab';
import { closeVillageHud, openVillageHud } from './uiVillageHud';

// 1920 by 1080 fullscreen and the reported 1920 by 912 window, both at 125% display scaling.
const FULL: Screen = { width: 1536, height: 864, ratio: 1.25 };
const WINDOW: Screen = { ...FULL, height: 730 };
const RECOVERY_FRAMES = 12;

function missingHotbar(): number {
  const hotbar = document.getElementById('hotbar');
  const tray = hotbar && drawnFor(hotbar);
  if (!tray?.rect() || hotbar!.querySelectorAll('.slot .icon').length < 3) {
    throw new Error('lab: the training yard skill bar is not ready');
  }
  const missing: string[] = [];
  tray.unpaintedTree(true, missing);
  return missing.length;
}

/** Resize the browser viewport between draws, then check the first atlas pass and its recovery. */
async function recover(lab: Lab, target: Screen, restored: boolean): Promise<{
  repacked: boolean; first: number; hotbarFirst: number; remaining: number; hotbarRemaining: number;
}> {
  const before = atlasRepacks.count;
  if (restored) {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }
  try {
    await lab.showOn(target);
  } finally {
    if (restored) {
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    }
  }
  await lab.step(1);
  const first = textsUnpainted().length, hotbarFirst = missingHotbar();
  for (let frame = 0; frame < RECOVERY_FRAMES; frame++) await lab.step(1);
  return {
    repacked: atlasRepacks.count > before, first, hotbarFirst,
    remaining: textsUnpainted().length, hotbarRemaining: missingHotbar(),
  };
}

export async function resizeHud(lab: Lab): Promise<Report> {
  const oldScreen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const oldDrawing = lab.drawing, oldClock = perfClock.now, oldPerf = perfHudSize();
  const lines: string[] = [], problems: string[] = [];
  try {
    lab.drawing = true;
    await lab.showOn(FULL);
    await openVillageHud(lab, false);
    setPerfHud(true, false);
    await lab.step(RECOVERY_FRAMES);
    if (missingHotbar() || textsUnpainted().length) throw new Error('lab: the HUD was incomplete before resizing');

    // Exhaust the real per-frame paint budget after its guaranteed paints. The default lab clock otherwise
    // stands still during a frame, so it would allow all the HUD paints in one go.
    let ms = oldClock();
    perfClock.now = () => ms += 2;
    for (const [name, target, restored] of [
      ['fullscreen exit', WINDOW, false],
      ['maximized after restore', FULL, true],
    ] as const) {
      const read = await recover(lab, target, restored);
      lines.push(`${name}: ${read.first} paints deferred (${read.hotbarFirst} in the skill bar), `
        + `${read.remaining} still missing after ${RECOVERY_FRAMES} frames (${read.hotbarRemaining} in the skill bar)`);
      if (!read.repacked || !read.first) problems.push(`${name}: the resize did not force a deferred atlas repaint`);
      if (read.remaining || read.hotbarRemaining) problems.push(`${name}: HUD artwork stayed missing after resizing`);
    }
  } finally {
    perfClock.now = oldClock;
    setPerfHudSize(oldPerf, false);
    closeVillageHud();
    lab.drawing = oldDrawing;
    await lab.showOn(oldScreen);
  }
  return { text: lines.join('\n'), problems };
}
