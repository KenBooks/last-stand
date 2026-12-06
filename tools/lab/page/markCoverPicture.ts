// `lab marks --stand step`'s picture of what it counted: the ground straight down with the marks, each square it
// judged tinted by whether the marks changed it, the raised or sunk ground (a step's top) green where covered and red
// where bare, the level floor blue where covered. The numbers it says are these squares counted.
import type { Pictured } from './lab';
import type { GroundCell } from './markFootprint';

/** The tints: the raised ground covered and bare, the level floor covered (bare floor left as drawn). */
const TINT = {
  raisedCovered: 'rgba(40, 220, 90, 0.55)',
  raisedBare: 'rgba(235, 40, 40, 0.65)',
  floorCovered: 'rgba(60, 140, 255, 0.3)',
};
/** how far past the judged squares the picture is cropped (px) */
const MARGIN = 24;

/** Where the judged ground lies in a picture straight down: its middle's pixel and the metres a pixel spans. */
export interface PlanScale {
  /** the picture straight down with the marks shown */
  canvas: HTMLCanvasElement;
  metresPerPixel: number;
}

/** The picture `label` of the squares judged (`cell` m across, each covered or not), over the plan, cropped to them. */
export function coverPicture(label: string, plan: PlanScale, cells: readonly GroundCell[],
  covered: readonly boolean[], cell: number): Pictured {
  const { canvas, metresPerPixel } = plan;
  const side = cell / metresPerPixel;
  const pixelOf = (metres: number, half: number): number => half + metres / metresPerPixel - side / 2;
  const xs = cells.map((square) => pixelOf(square.east, canvas.width / 2));
  const ys = cells.map((square) => pixelOf(square.south, canvas.height / 2));
  const left = Math.max(0, Math.floor(Math.min(...xs) - MARGIN));
  const top = Math.max(0, Math.floor(Math.min(...ys) - MARGIN));
  const right = Math.min(canvas.width, Math.ceil(Math.max(...xs) + side + MARGIN));
  const bottom = Math.min(canvas.height, Math.ceil(Math.max(...ys) + side + MARGIN));
  const out = document.createElement('canvas');
  out.width = right - left;
  out.height = bottom - top;
  const context = out.getContext('2d')!;
  context.drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
  cells.forEach((square, index) => {
    const tint = tintOf(square.off, covered[index]);
    if (!tint) return;
    context.fillStyle = tint;
    context.fillRect(xs[index] - left, ys[index] - top, side, side);
  });
  const tile = { view: 'coverage', png: out.toDataURL('image/png'), width: out.width, height: out.height };
  return { label, tiles: [tile], notes: ['raised: green covered, red bare; floor: blue covered'] };
}

/** A square's tint, or none for bare level floor. */
function tintOf(raised: boolean, covered: boolean): string | null {
  if (raised) return covered ? TINT.raisedCovered : TINT.raisedBare;
  return covered ? TINT.floorCovered : null;
}
