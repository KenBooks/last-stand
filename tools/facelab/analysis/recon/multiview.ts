// Facelab's 3D rebuild, the views fitted together: one shape for every view and a pose and expression per view (weak
// perspective, one scale: a turnaround's views share it), by least squares to what each view shows:
//   - its landmarks (MediaPipe's, a detector apart from the network): brows, eyes, nose, lips, chin;
//   - in a side view, the profile: how far forward the skin reaches in each row from the brow to the chin;
//   - in a front view, the jaw's outline where it was placed by hand (under the beard);
//   - in a three-quarter view, the far cheek's and jaw's outline as the detector found it.
// The shape is held to real faces' by a prior on its coefficients (their spread over the scans). Parameters: the
// shape's 40, the scale, then per view 16: its turn (a rotation vector), its shift, its scale against the shared one
// (a log), its expression's 10.

import { type Mat3, type Point, rodrigues } from '../geometry';
import { type FaceModel, faceShape, spreads } from './bfm';
import { leastSquares, type Problem, type Solution } from './leastSquares';

/** A landmark target: the 68-point scheme's index, where it is in the picture, its weight. */
export interface LandmarkTarget {
  k: number;
  at: Point;
  weight: number;
}

/**
 * An outline target: at picture row `row`, the model's extreme x on `side` (-1 its leftmost, 1 its rightmost) should
 * reach `x`, give or take `allow` mm it may reach past (+), weighted.
 */
export interface OutlineTarget {
  row: number;
  x: number;
  side: number;
  weight: number;
  allow: number;
}

/** What a view gives the fit. */
export interface ViewTargets {
  name: string;
  landmarks: LandmarkTarget[];
  outline: OutlineTarget[];
  /** its starting turn, degrees */
  yaw0: number;
  /** a prior on its turn (mean, sd degrees): a front view, or a view with no landmarks, is drawn square to the face */
  yawPrior?: [number, number];
  /** where its nose's tip is (MediaPipe's point 1), to start its shift from */
  noseTip: Point;
}

/** A fitted view: its rotation, shift, expression and scale. */
export interface FittedView {
  R: Mat3;
  t: Point;
  e: Float64Array;
  scale: number;
}

/** The fit: the shape, the shared scale, each view's pose, its cost, and each view's residuals (landmarks, outline). */
export interface MultiviewFit {
  a: Float64Array;
  scale: number;
  views: FittedView[];
  cost: number;
  parts: Record<string, Float64Array>;
}

const SHAPE = 40;
const BLOCK = 16;
/** how near a row a vertex must be to count for an outline target, px */
const BAND = 2.5;

/** where view i's block of parameters starts */
const blockAt = (i: number) => SHAPE + 1 + i * BLOCK;

/** a view's pose out of the parameters */
function poseOf(x: Float64Array, i: number): FittedView {
  const at = blockAt(i);
  return {
    R: rodrigues([x[at], x[at + 1], x[at + 2]]),
    t: [x[at + 3], x[at + 4]],
    e: x.subarray(at + 6, at + 16),
    scale: x[SHAPE] * Math.exp(x[at + 5]),
  };
}

/** The multiview problem: its residuals and their Jacobian, computed view by view. */
class Multiview implements Problem {
  private readonly shapeSpread: Float64Array;
  private readonly expressionSpread: Float64Array;
  /** each view's block's length in the residuals, and where it starts */
  private readonly lengths: number[];
  private readonly starts: number[];
  readonly total: number;

  constructor(
    private readonly model: FaceModel, private readonly views: ViewTargets[], private readonly lambda: number,
    private readonly sharedScale: boolean,
  ) {
    const { shape, expression } = spreads(model);
    this.shapeSpread = shape;
    this.expressionSpread = expression;
    this.lengths = views.map((v) => 2 * v.landmarks.length + v.outline.length + (v.yawPrior ? 1 : 0));
    this.starts = [];
    let at = 0;
    for (const length of this.lengths) {
      this.starts.push(at);
      at += length;
    }
    this.total = at + SHAPE + views.length * (10 + (sharedScale ? 1 : 0));
  }

  /** view i's mesh (in the model's units) at x */
  vertices(x: Float64Array, i: number): Float64Array {
    return faceShape(this.model, x.subarray(0, SHAPE), poseOf(x, i).e);
  }

  /** view i's residuals from its mesh, written into `out` at its block */
  private viewBlock(x: Float64Array, i: number, vertices: Float64Array, out: Float64Array): void {
    const view = this.views[i];
    const pose = poseOf(x, i);
    const { R, t, scale } = pose;
    const count = vertices.length / 3;
    const px = new Float64Array(count);
    const py = new Float64Array(count);
    for (let v = 0; v < count; v++) {
      const [vx, vy, vz] = [vertices[v * 3], vertices[v * 3 + 1], vertices[v * 3 + 2]];
      px[v] = (R[0] * vx + R[1] * vy + R[2] * vz) * scale + t[0];
      py[v] = -(R[3] * vx + R[4] * vy + R[5] * vz) * scale + t[1];
    }
    let at = this.starts[i];
    for (const target of view.landmarks) {
      const vertex = this.model.landmarks[target.k];
      out[at++] = (px[vertex] - target.at[0]) * target.weight;
      out[at++] = (py[vertex] - target.at[1]) * target.weight;
    }
    if (view.outline.length) {
      const rows = rowBuckets(py);
      for (const target of view.outline) {
        const extreme = rows.extremeX(px, py, target.row, target.side);
        if (extreme === null) {
          out[at++] = 30 * target.weight;
          continue;
        }
        // (+ the model reaches out past the target)
        out[at++] = ((extreme - target.x) * target.side - target.allow * x[SHAPE] * 1000) * target.weight;
      }
    }
    if (view.yawPrior) {
      const yaw = (Math.atan2(R[2], R[8]) * 180) / Math.PI;
      out[at++] = (20 * (yaw - view.yawPrior[0])) / view.yawPrior[1];
    }
  }

  /** the priors: the shape's coefficients, each view's expression and its scale against the shared one */
  private priors(x: Float64Array, out: Float64Array): void {
    let at = this.starts.at(-1)! + this.lengths.at(-1)!;
    const root = Math.sqrt(this.lambda);
    for (let j = 0; j < SHAPE; j++) out[at++] = (root * 3 * x[j]) / this.shapeSpread[j];
    this.views.forEach((_, i) => {
      const block = blockAt(i);
      for (let j = 0; j < 10; j++) out[at++] = (root * 2 * x[block + 6 + j]) / this.expressionSpread[j];
      if (this.sharedScale) out[at++] = 1000 * x[block + 5];
    });
  }

  /** every residual from each view's mesh */
  private assemble(x: Float64Array, meshes: Float64Array[]): Float64Array {
    const out = new Float64Array(this.total);
    meshes.forEach((mesh, i) => this.viewBlock(x, i, mesh, out));
    this.priors(x, out);
    return out;
  }

  residuals(x: Float64Array): Float64Array {
    return this.assemble(x, this.views.map((_, i) => this.vertices(x, i)));
  }

  /** each parameter's column by a forward difference, only the blocks it moves recomputed */
  jacobian(x: Float64Array, r: Float64Array): Float64Array[] {
    const meshes = this.views.map((_, i) => this.vertices(x, i));
    const columns: Float64Array[] = [];
    for (let j = 0; j < x.length; j++) {
      const step = 1.49e-8 * Math.max(1, Math.abs(x[j]));
      const moved = Float64Array.from(x);
      moved[j] += step;
      const trial = Float64Array.from(r);
      const view = j > SHAPE ? Math.floor((j - SHAPE - 1) / BLOCK) : -1;
      if (j < SHAPE) {
        // (a shape coefficient moves every view's mesh along its basis vector)
        const shifted = meshes.map((mesh) => this.alongShapeBasis(mesh, j, step));
        shifted.forEach((mesh, i) => this.viewBlock(moved, i, mesh, trial));
      } else if (j === SHAPE) {
        meshes.forEach((mesh, i) => this.viewBlock(moved, i, mesh, trial));
      } else {
        const within = j - blockAt(view);
        const mesh = within >= 6 ? this.alongExpressionBasis(meshes[view], within - 6, step) : meshes[view];
        this.viewBlock(moved, view, mesh, trial);
      }
      this.priors(moved, trial);
      columns.push(Float64Array.from(trial, (value, k) => (value - r[k]) / step));
    }
    return columns;
  }

  /** a mesh moved `step` along shape basis vector j */
  private alongShapeBasis(mesh: Float64Array, j: number, step: number): Float64Array {
    const out = Float64Array.from(mesh);
    for (let row = 0; row < out.length; row++) out[row] += this.model.shapeBasis[row * SHAPE + j] * step;
    return out;
  }

  /** a mesh moved `step` along expression basis vector j */
  private alongExpressionBasis(mesh: Float64Array, j: number, step: number): Float64Array {
    const out = Float64Array.from(mesh);
    for (let row = 0; row < out.length; row++) out[row] += this.model.expressionBasis[row * 10 + j] * step;
    return out;
  }

  /** each view's residuals (landmarks and outline, not its turn's prior), named by view */
  parts(x: Float64Array): Record<string, Float64Array> {
    const r = this.residuals(x);
    return Object.fromEntries(this.views.map((view, i) => {
      const length = 2 * view.landmarks.length + view.outline.length;
      return [view.name, r.slice(this.starts[i], this.starts[i] + length)];
    }));
  }
}

/** a mesh's vertices bucketed by their picture row, to find the ones near a row quickly */
function rowBuckets(py: Float64Array) {
  let low = Infinity;
  let high = -Infinity;
  for (const y of py) {
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  const first = Math.floor(low);
  const size = Math.floor(high) - first + 1;
  const counts = new Int32Array(size + 1);
  for (const y of py) counts[Math.floor(y) - first + 1]++;
  for (let b = 1; b <= size; b++) counts[b] += counts[b - 1];
  const order = new Int32Array(py.length);
  const fill = counts.slice(0, size);
  py.forEach((y, v) => {
    order[fill[Math.floor(y) - first]++] = v;
  });
  return {
    /** the extreme x (side -1 the least, 1 the most) of the vertices within BAND of a row, or null */
    extremeX(px: Float64Array, ys: Float64Array, row: number, side: number): number | null {
      const from = Math.max(0, Math.floor(row - BAND) - first);
      const to = Math.min(size - 1, Math.floor(row + BAND) - first);
      let best: number | null = null;
      for (let b = from; b <= to; b++) {
        for (let k = counts[b]; k < counts[b + 1]; k++) {
          const v = order[k];
          if (Math.abs(ys[v] - row) >= BAND) continue;
          if (best === null || (side < 0 ? px[v] < best : px[v] > best)) best = px[v];
        }
      }
      return best;
    },
  };
}

/** a problem with some parameters held: only `free` move, the rest stay at `base`'s */
function holding(problem: Problem, base: Float64Array, free: number[]): Problem {
  const full = (z: Float64Array) => {
    const x = Float64Array.from(base);
    free.forEach((index, k) => {
      x[index] = z[k];
    });
    return x;
  };
  return {
    residuals: (z) => problem.residuals(full(z)),
    jacobian: (z, r) => {
      const columns = problem.jacobian(full(z), r);
      return free.map((index) => columns[index]);
    },
  };
}

/** the full parameter vector a start sets out from: the shape, the scale, each view turned to its start, shifted */
function startFrom(model: FaceModel, views: ViewTargets[], a0: Float64Array, scale0: number): Float64Array {
  const x = new Float64Array(SHAPE + 1 + views.length * BLOCK);
  x.set(a0, 0);
  x[SHAPE] = scale0;
  const nose = faceShape(model, a0, null, Int32Array.of(model.landmarks[30]));
  views.forEach((view, i) => {
    const yaw = (view.yaw0 * Math.PI) / 180;
    const R = rodrigues([0, yaw, 0]);
    const p = [R[0] * nose[0] + R[1] * nose[1] + R[2] * nose[2], R[3] * nose[0] + R[4] * nose[1] + R[5] * nose[2]];
    const at = blockAt(i);
    x[at + 1] = yaw;
    x[at + 3] = view.noseTip[0] - p[0] * scale0;
    x[at + 4] = view.noseTip[1] + p[1] * scale0;
  });
  return x;
}

/**
 * The views fitted together from each start (from one alone it can settle in a strained fit), the best kept: the
 * poses first with the shape and expressions held, then everything.
 */
export function fitViews(
  model: FaceModel, views: ViewTargets[], starts: Float64Array[], scale0: number, lambda = 1, sharedScale = true,
): MultiviewFit & { costs: number[] } {
  const problem = new Multiview(model, views, lambda, sharedScale);
  const fits: Solution[] = starts.map((a0) => {
    const x0 = startFrom(model, views, a0, scale0);
    const poses: number[] = [SHAPE];
    views.forEach((_, i) => poses.push(...[0, 1, 2, 3, 4, 5].map((k) => blockAt(i) + k)));
    const posed = leastSquares(holding(problem, x0, poses), Float64Array.from(poses, (k) => x0[k]), 200);
    const x1 = Float64Array.from(x0);
    poses.forEach((index, k) => {
      x1[index] = posed.x[k];
    });
    return leastSquares(problem, x1, 400);
  });
  const best = fits.reduce((a, b) => (b.cost < a.cost ? b : a));
  return {
    a: best.x.slice(0, SHAPE), scale: best.x[SHAPE], views: views.map((_, i) => poseOf(Float64Array.from(best.x), i)),
    cost: best.cost, parts: problem.parts(best.x), costs: fits.map((f) => f.cost),
  };
}
