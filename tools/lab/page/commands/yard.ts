// The page entry point for `lab yard`.
import type { Lab, Report } from '../lab';
import type { YardOptions } from '../yard';

/** Every castable skill cast in the training yard, the hero set up as its fixture says first (his gear). */
export async function yard(lab: Lab, options: YardOptions): Promise<Report> {
  const { measureYard } = await import('../yard');
  return measureYard(lab, options);
}
