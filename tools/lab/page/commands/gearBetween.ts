// `gearBetween`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { GearBetweenOptions } from '../gearBetween';

/** The inventory between a run's waves: what's shown, a swap, a throw lost at the next wave and at a bank. */
export async function gearBetween(lab: Lab, command: GearBetweenOptions): Promise<Report> {
  const { gearBetween: measure } = await import('../gearBetween');
  return measure(lab, command);
}
