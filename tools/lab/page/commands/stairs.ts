import type { Lab, Report } from '../lab';
import type { StairOptions } from '../stairs';

/** Follow the knees and feet for the full length of the stair. */
export async function stairs(lab: Lab, options: StairOptions): Promise<Report> {
  const { walkStairs } = await import('../stairs');
  return walkStairs(lab, options);
}
