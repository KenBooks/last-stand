// Facelab's 3D rebuild: non-linear least squares (what scipy's least_squares did for recon.py): Levenberg-Marquardt,
// its damping scaled by each parameter's own Jacobian column (scipy's x_scale='jac'), stopping when the cost stops
// falling (a relative 1e-8, scipy's ftol) or after a number of evaluations.

import { solve } from '../numeric';

/** A least-squares problem: its residuals at x, and their Jacobian there (a column a parameter). */
export interface Problem {
  residuals(x: Float64Array): Float64Array;
  /** each parameter's column of d residuals / d x at x (whose residuals are `r`) */
  jacobian(x: Float64Array, r: Float64Array): Float64Array[];
}

/** A least-squares solution: the parameters, half the sum of squared residuals there, the evaluations it took. */
export interface Solution {
  x: Float64Array;
  cost: number;
  evaluations: number;
}

/** half the sum of squares */
const halfSquares = (r: Float64Array): number => r.reduce((sum, v) => sum + v * v, 0) / 2;

/** The parameters minimising the problem's cost from `start`. */
export function leastSquares(problem: Problem, start: Float64Array, maxEvaluations: number): Solution {
  let x = Float64Array.from(start);
  let r = problem.residuals(x);
  let cost = halfSquares(r);
  let evaluations = 1;
  const n = x.length;
  const scale = new Float64Array(n);
  let damping = 1e-3;
  while (evaluations < maxEvaluations) {
    const columns = problem.jacobian(x, r);
    // (the normal equations: J'J and J'r)
    const normal = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const gradient = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      const ci = columns[i];
      for (let k = 0; k < ci.length; k++) gradient[i] += ci[k] * r[k];
      for (let j = i; j < n; j++) {
        const cj = columns[j];
        let sum = 0;
        for (let k = 0; k < ci.length; k++) sum += ci[k] * cj[k];
        normal[i][j] = sum;
        normal[j][i] = sum;
      }
      scale[i] = Math.max(scale[i], Math.sqrt(normal[i][i]) || 1e-12);
    }
    let improved = false;
    while (evaluations < maxEvaluations) {
      const damped = normal.map((row, i) => row.map((value, j) => (i === j ? value + damping * scale[i] ** 2 : value)));
      const step = solve(damped, gradient.map((g) => -g));
      const trial = Float64Array.from(x, (value, i) => value + step[i]);
      const trialR = problem.residuals(trial);
      evaluations++;
      const trialCost = halfSquares(trialR);
      if (Number.isFinite(trialCost) && trialCost < cost) {
        const fell = (cost - trialCost) / Math.max(cost, 1e-300);
        x = trial;
        r = trialR;
        cost = trialCost;
        damping = Math.max(damping / 3, 1e-12);
        improved = true;
        if (fell < 1e-8) return { x, cost, evaluations };
        break;
      }
      damping *= 4;
      if (damping > 1e12) return { x, cost, evaluations };
    }
    if (!improved) break;
  }
  return { x, cost, evaluations };
}
