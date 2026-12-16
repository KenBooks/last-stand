// The share of the figure that crosses the highlight limit with only the firelight added. The
// figure includes equipment. Keep the exact frame for inspection before the idle animation moves.
import type { Node, PointLight } from './sceneApi.ts';
import { G } from '../../../src/state';
import { boxRound, tileOf } from './hallGlow';
import { drawFrame, type Canvas } from './light';
import type { Lab, Pictured } from './lab';

/** How far a pixel must change when the hero is hidden and the fewest changed pixels for a reading. */
const HIS_PIXEL = 0.04;
const HIS_FEWEST = 200;
const CROP_METRES = 3.4;

/** Hide the flames for all three reads. Otherwise their pixels count as the hero's too. */
export function bodyBurned(lab: Lab, flames: Node[], light: PointLight, limit: number):
  { share: number; picture: () => Pictured } {
  const intensity = light.intensity;
  const hero = G.player.obj;
  const visible = hero.visible;
  let lit: Canvas, dark: Canvas, without: Float32Array;
  try {
    for (const mesh of flames) mesh.visible = false;
    lit = drawFrame(lab);
    light.intensity = 0;
    dark = drawFrame(lab);
    light.intensity = intensity;
    hero.visible = false;
    without = drawFrame(lab).pixels;
  } finally {
    hero.visible = visible;
    light.intensity = intensity;
    for (const mesh of flames) mesh.visible = true;
  }
  const hot: number[] = [];
  let his = 0;
  const frame = lit.pixels, unlit = dark.pixels;
  for (let p = 0; p < frame.length; p += 4) {
    if (Math.abs(frame[p] - without[p]) + Math.abs(frame[p + 1] - without[p + 1]) < HIS_PIXEL) continue;
    his++;
    if (Math.max(unlit[p], unlit[p + 1], unlit[p + 2]) > limit) continue;
    if (Math.max(frame[p], frame[p + 1], frame[p + 2]) > limit) hot.push(p);
  }
  if (his < HIS_FEWEST) throw new Error(`lab: village: only ${his} pixels of him drawn beside the fire`);
  return { share: hot.length / his, picture: () => highlightPicture(lit, dark, hot) };
}

function highlightPicture(lit: Canvas, unlit: Canvas, hot: number[]): Pictured {
  const at = G.player.obj.position.clone();
  at.y += 1;
  const { width, height, left, bottom } = boxRound(at, CROP_METRES);
  const crop = (frame: Canvas) => {
    const pixels = new Float32Array(width * height * 4);
    for (let y = 0; y < height; y++) {
      const start = ((y + bottom) * frame.width + left) * 4;
      pixels.set(frame.pixels.subarray(start, start + width * 4), y * width * 4);
    }
    return { ...frame, pixels, width, height };
  };
  const shown = crop(lit);
  const marked = crop(lit);
  let inside = 0;
  for (const pixel of hot) {
    const x = (pixel / 4) % lit.width - left;
    const y = Math.floor(pixel / 4 / lit.width) - bottom;
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    marked.pixels.set([0, 1, 1, 1], (y * width + x) * 4);
    inside++;
  }
  return {
    label: 'firelight on the hero',
    tiles: [tileOf('without firelight', crop(unlit)), tileOf('lit', shown), tileOf('added highlights', marked)],
    notes: [inside + ' of ' + hot.length + ' bright pixels in the crop'],
  };
}
