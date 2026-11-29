// The hand reference's own sheet: each hand from six studio views, orthographic, lit softly from the camera, on
// grey, by a small z-buffered rasteriser (`studio.mjs` is the comparison's; this one is the reference's first look).
import { createCanvas } from '@napi-rs/canvas';
import { cross, dot, norm, scale, sub, transposedTimes, unit } from './vec.mjs';
import { vertex } from './makehuman.mjs';

/** each studio view: where the camera stands from the hand (in the hand's frame), and its up */
export const VIEWS = {
  back: [[0, 0, 1], [0, 1, 0]],
  palm: [[0, 0, -1], [0, 1, 0]],
  'thumb side': [[-1, 0, 0], [0, 1, 0]],
  'little side': [[1, 0, 0], [0, 1, 0]],
  knuckles: [[0, 1, 0], [0, 0, 1]],
  quarter: [[-0.6, 0.35, 0.72], [0, 1, 0]],
};
/** the picture's width in knuckle breadths */
const FIELD = 2.6;
const SKIN = [224, 172, 150];
const GREY = [115, 115, 115];
/** the light where nothing has drawn yet (only ever seen where something has) */
const UNLIT = 0.45;
const LABEL_HEIGHT = 20;
const SHEET_BACKDROP = 'rgb(30, 30, 30)';
const LABEL_COLOUR = 'rgb(230, 230, 230)';

/** The middle of the box round the vertices the triangles use. */
function centreOf(model) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const index of new Set(model.tris.flat())) {
    const at = vertex(model.positions, index);
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], at[axis]);
      high[axis] = Math.max(high[axis], at[axis]);
    }
  }
  return scale([low[0] + high[0], low[1] + high[1], low[2] + high[2]], 0.5);
}

/** The camera's axes (right, up, away from it) for `view`, in the model's space. */
function cameraOf(model, view) {
  const [standInHand, upInHand] = VIEWS[view];
  const stand = transposedTimes(model.frame, standInHand);
  const look = unit(scale(stand, -1));
  const right = unit(cross(transposedTimes(model.frame, upInHand), look));
  return [right, cross(look, right), look];
}

/**
 * One triangle into the buffers: its pixels nearer the camera than what's there (`depth` grows towards the camera).
 * @param {{ depth: Float64Array, shade: Float64Array, size: number }} buffers
 * @param {number[][]} corners each corner's [x, y, depth away from the camera]
 * @param {number} light
 */
export function fill(buffers, corners, light) {
  const { depth, shade, size } = buffers;
  const [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]] = corners;
  const left = Math.trunc(Math.max(Math.min(x0, x1, x2), 0));
  const right = Math.trunc(Math.min(Math.max(x0, x1, x2) + 1, size));
  const top = Math.trunc(Math.max(Math.min(y0, y1, y2), 0));
  const bottom = Math.trunc(Math.min(Math.max(y0, y1, y2) + 1, size));
  if (left >= right || top >= bottom) return;
  const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (det === 0) return;
  for (let row = top; row < bottom; row++) {
    const py = row + 0.5;
    for (let column = left; column < right; column++) {
      const px = column + 0.5;
      const w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / det;
      const w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / det;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const near = -(w0 * z0 + w1 * z1 + w2 * z2);
      const pixel = row * size + column;
      if (near <= depth[pixel]) continue;
      depth[pixel] = near;
      shade[pixel] = light;
    }
  }
}

/**
 * The hand seen orthographically from `view`, lit softly from the camera, on grey, as RGBA pixels.
 * @param {import('./fist.mjs').Model} model
 * @param {string} view
 * @param {number} size
 */
export function render(model, view, size) {
  const camera = cameraOf(model, view);
  const centre = centreOf(model);
  const pixels = size / (FIELD * model.breadth);
  const screenOf = (index) => {
    const offset = sub(vertex(model.positions, index), centre);
    const local = camera.map((axis) => dot(offset, axis));
    return [local[0] * pixels + size / 2, size / 2 - local[1] * pixels, local[2], local];
  };
  const buffers = { depth: new Float64Array(size * size).fill(-Infinity), shade: new Float64Array(size * size), size };
  buffers.shade.fill(UNLIT);
  for (const [a, b, c] of model.tris) {
    if (a === b || b === c || a === c) continue;
    const corners = [screenOf(a), screenOf(b), screenOf(c)];
    const normal = cross(sub(corners[1][3], corners[0][3]), sub(corners[2][3], corners[0][3]));
    const length = norm(normal);
    if (length === 0) continue;
    fill(buffers, corners, 0.25 + (0.75 * Math.abs(normal[2])) / length);
  }
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let pixel = 0; pixel < size * size; pixel++) {
    const hit = Number.isFinite(buffers.depth[pixel]);
    for (let channel = 0; channel < 3; channel++) {
      // truncated, as an array of floats cast to bytes is
      rgba[pixel * 4 + channel] = hit ? Math.trunc(buffers.shade[pixel] * SKIN[channel]) : GREY[channel];
    }
    rgba[pixel * 4 + 3] = 255;
  }
  return rgba;
}

/**
 * Each hand's views in a row, the rows one above the other, each tile labelled: a PNG.
 * @param {[string, import('./fist.mjs').Model][]} rows
 * @param {number} size
 * @returns {Buffer}
 */
export function sheet(rows, size) {
  const views = Object.keys(VIEWS);
  const canvas = createCanvas(size * views.length, (size + LABEL_HEIGHT) * rows.length);
  const context = canvas.getContext('2d');
  context.fillStyle = SHEET_BACKDROP;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = '12px sans-serif';
  context.textBaseline = 'top';
  context.fillStyle = LABEL_COLOUR;
  rows.forEach(([name, model], row) => {
    const top = row * (size + LABEL_HEIGHT);
    views.forEach((view, column) => {
      const tile = context.createImageData(size, size);
      tile.data.set(render(model, view, size));
      context.putImageData(tile, column * size, top + LABEL_HEIGHT);
      context.fillText(`${name}: ${view}`, column * size + 6, top + 4);
    });
  });
  return canvas.toBuffer('image/png');
}
