// `colossusScaling`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** Colossus Form's step, the blow's share taken and the step's ring at wave 1, 20 and 60. */
export async function colossusScaling(
  lab: Lab, command: import('../colossusScaling').ColossusScalingOptions,
): Promise<Report> {
  const { colossusScaling: measure } = await import('../colossusScaling');
  return measure(lab, command);
}
