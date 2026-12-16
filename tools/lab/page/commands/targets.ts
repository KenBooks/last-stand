// `targets`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TargetsOptions } from '../targets';
import type { Lab, Report } from '../lab';

/** Every ranger skill held at a foe, the foes it outlines read. */
export async function targets(lab: Lab, command: TargetsOptions): Promise<Report> {
  const { measureTargets } = await import('../targets');
  return measureTargets(lab, command);
}
