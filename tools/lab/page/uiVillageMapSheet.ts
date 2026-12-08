// tools/lab ui `villageMap`'s parchment: the map's sheet read off the engine's frame, its share of the sheet's box
// that's parchment. From play (#1257, "Mini Map in Village Fails to Open"): the map opened as its names, Close and
// the hero's arrow over the village, no sheet under them. The atlas was full and packed again every frame unchanged
// (`packedAsIs` in src/ui/overlay/atlas.ts), so the sheet's four pictures never found a slot, and the check read the
// names alone and passed. Its canary takes the sheet's pictures away (each panel's canvas emptied for its read).
import type { Lab } from './lab';
import { boxOf } from './lab';
import { readOpaque } from './pixels';
import { render } from '../../../src/core/renderer';
import { overChanged } from '../../../src/engine/frameChanged';
import type { TouchFound } from './uiTouch';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_SHEET_CANARY = { name: 'no parchment', what: 'the sheet\'s pictures taken away' };
/** the least share of the sheet's box that must read as parchment (the map is painted to its ruled border, so its
 *  bare margin, title, compass and scale are what reads: 15 to 21% from a phone's screen to a desktop's; the
 *  missing one read the village's grass under it, none) */
const PARCHMENT_LEAST = 0.08;
/** frames for the kit to draw the sheet again after a change */
const SETTLE = 3;

/** Whether a pixel is the parchment's: a light warm paper (`#f0e2c4` and its washes), never grass or a roof. */
function isParchment(red: number, green: number, blue: number): boolean {
  return red > 170 && green > 150 && blue > 110 && red - blue > 25 && red >= green;
}

/** The share of the sheet's box drawn as parchment, read in the task that drew it. */
function parchmentShare(): number {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  // (drawn in this task, to be read in it: a still frame with nothing changed is left as drawn)
  overChanged('the lab');
  render();
  const image = readOpaque({ left: sheet.left, top: sheet.top, width: sheet.width, height: sheet.height });
  let paper = 0;
  const pixels = image.data.length / 4;
  for (let i = 0; i < image.data.length; i += 4) {
    if (isParchment(image.data[i], image.data[i + 1], image.data[i + 2])) paper++;
  }
  return pixels ? paper / pixels : 0;
}

/** What the share read says, and whether it's too little. */
function sheetFound(share: number): TouchFound {
  const lines = [`  the sheet: ${(share * 100).toFixed(0)}% of its box parchment`];
  const problems = share < PARCHMENT_LEAST
    ? [`villageMap: ${VILLAGE_MAP_SHEET_CANARY.name} (${(share * 100).toFixed(1)}% of the sheet's box)`]
    : [];
  return { lines, problems };
}

/** The map's sheet as drawn now. */
export function villageMapSheet(): TouchFound {
  return sheetFound(parchmentShare());
}

/** The sheet read with its panels' pictures taken away (each canvas emptied, its picture kept and put back), which
 *  must be found. */
export async function villageMapSheetCanary(lab: Lab): Promise<TouchFound> {
  const canvases = [...document.querySelectorAll<HTMLCanvasElement>('#vmap canvas')];
  const kept = canvases.map((canvas) => {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')!.drawImage(canvas, 0, 0);
    return copy;
  });
  for (const canvas of canvases) canvas.width = 0;
  try {
    await lab.step(SETTLE);
    return villageMapSheet();
  } finally {
    canvases.forEach((canvas, i) => {
      canvas.width = kept[i].width;
      canvas.height = kept[i].height;
      canvas.getContext('2d')!.drawImage(kept[i], 0, 0);
    });
    await lab.step(SETTLE);
  }
}
