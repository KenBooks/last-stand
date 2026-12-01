// Facelab's dense maps: sheet-dense.png, three maps each from the front, the reference's three-quarter turn and its
// side panel's: ours against the reference, ours against the real face nearest it, and our skin's curvature.

import { Drawing, labelled } from '../draw';
import { aboveEachOther, besideEachOther, Picture } from '../picture';
import { renderColoured } from '../recon/render';

const SIZE = { width: 520, height: 640 };
/** px per mm */
const SCALE = 3.2;
/** the head's middle, which each view turns about (mm) */
const MIDDLE = [0, 85, 30];

/** A map: its title, its mesh (x y z mm), triangles and a colour per vertex (RGB). */
export interface DenseMap {
  title: string;
  points: Float64Array;
  triangles: Int32Array;
  colours: Float64Array;
}

/** a mesh turned `yaw` degrees (his left toward us) and put in a tile's pixels: x right, y down, z toward us */
function view(points: Float64Array, yaw: number): Float64Array {
  const angle = (yaw * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const out = new Float64Array(points.length);
  for (let k = 0; k < points.length; k += 3) {
    const [x, y, z] = [points[k] - MIDDLE[0], points[k + 1] - MIDDLE[1], points[k + 2] - MIDDLE[2]];
    const turnedX = cos * x - sin * z;
    const turnedZ = sin * x + cos * z;
    out[k] = turnedX * SCALE + SIZE.width / 2;
    out[k + 1] = -y * SCALE + SIZE.height / 2;
    out[k + 2] = turnedZ * SCALE;
  }
  return out;
}

/** Red where a value is +, blue where -, white near 0, full at `full`: an RGB colour per value. */
export function diverging(values: Float64Array, full: number): Float64Array {
  const out = new Float64Array(values.length * 3);
  const red = [225, 40, 40];
  const blue = [30, 110, 225];
  values.forEach((value, k) => {
    const share = Math.min(1, Math.abs(value) / full);
    const colour = value > 0 ? red : blue;
    for (let channel = 0; channel < 3; channel++) {
      out[k * 3 + channel] = colour[channel] * share + 235 * (1 - share);
    }
  });
  return out;
}

/** a white bar with a title, as wide as its row */
function titleBar(title: string, width: number): Picture {
  return new Drawing(Picture.filled(width, 30, [255, 255, 255])).text(title, 8, 21, [0, 0, 0], 18).picture();
}

/** The sheet: each map a row of three tiles, the front, turned `yaw34` and turned `yawSide`. */
export function denseSheet(maps: DenseMap[], yaw34: number, yawSide: number): Picture {
  const turns: [number, string][] = [[0, 'front'], [yaw34, `turned ${Math.round(yaw34)}`],
    [yawSide, `turned ${Math.round(yawSide)}`]];
  const rows: Picture[] = [];
  for (const map of maps) {
    const tiles = turns.map(([yaw, name]) => labelled(
      renderColoured(view(map.points, yaw), map.triangles, map.colours, SIZE.width, SIZE.height), name));
    const row = besideEachOther(tiles);
    rows.push(titleBar(map.title, row.width), row);
  }
  return aboveEachOther(rows);
}
