// `armIk`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { ArmIkOptions } from '../armIk';

/** `lab armik`: every arm solve done by the engine and by the script, compared. */
export async function armIk(lab: Lab, options: ArmIkOptions): Promise<Report> {
  const { armIk: check } = await import('../armIk');
  return check(lab, options);
}
