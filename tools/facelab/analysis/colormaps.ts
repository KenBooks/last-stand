// Facelab's analysis: the colour maps the Python stages' sheets took from OpenCV (inferno, twilight shifted, turbo,
// cool), as their key colours run through or, for turbo, Google's polynomial fit of it. They only colour pictures for
// the eye: no measure reads them.

import type { Colour } from './draw';
import { Picture } from './picture';

/** A colour map: a value 0..1 to a colour. */
export type ColourMap = (value: number) => Colour;

/** a map running through evenly spaced key colours */
function throughKeys(keys: Colour[]): ColourMap {
  return (value) => {
    const at = Math.min(1, Math.max(0, value)) * (keys.length - 1);
    const low = Math.min(keys.length - 2, Math.floor(at));
    const t = at - low;
    return keys[low].map((c, i) => Math.round(c + (keys[low + 1][i] - c) * t)) as Colour;
  };
}

/** black through purple and orange to pale yellow */
export const INFERNO = throughKeys([
  [0, 0, 4], [31, 12, 72], [85, 15, 109], [136, 34, 106], [186, 54, 85], [227, 89, 51], [249, 142, 9],
  [248, 201, 50], [252, 255, 164],
]);

/** dark, blue, near white at the middle, red, dark: a signed value about 0.5 */
export const TWILIGHT_SHIFTED = throughKeys([
  [47, 20, 54], [72, 68, 140], [94, 130, 186], [160, 190, 210], [226, 217, 226], [214, 168, 150],
  [173, 72, 74], [110, 30, 60], [47, 20, 54],
]);

/** cyan to magenta */
export const COOL: ColourMap = (value) => {
  const v = Math.min(1, Math.max(0, value));
  return [Math.round(255 * v), Math.round(255 * (1 - v)), 255];
};

/** Google's turbo, by its polynomial fit */
export const TURBO: ColourMap = (value) => {
  const x = Math.min(1, Math.max(0, value));
  const poly = (c: number[]) => c.reduce((sum, k, i) => sum + k * x ** i, 0);
  const red = poly([0.13572138, 4.6153926, -42.66032258, 132.13108234, -152.94239396, 59.28637943]);
  const green = poly([0.09140261, 2.19418839, 4.84296658, -14.18503333, 4.27729857, 2.82956604]);
  const blue = poly([0.1066733, 12.64194608, -60.58204836, 110.36276771, -89.90310912, 27.34824973]);
  return [red, green, blue].map((c) => Math.round(255 * Math.min(1, Math.max(0, c)))) as Colour;
};

/** A one-channel picture of bytes (0..255) coloured by a map (cv2.applyColorMap). */
export function applyColourMap(picture: Picture, map: ColourMap): Picture {
  const table = Array.from({ length: 256 }, (_, i) => map(i / 255));
  const out = new Picture(picture.width, picture.height, 3, true);
  for (let i = 0; i < picture.width * picture.height; i++) {
    const colour = table[Math.min(255, Math.max(0, Math.round(picture.data[i * picture.channels])))];
    out.data.set(colour, i * 3);
  }
  return out;
}
