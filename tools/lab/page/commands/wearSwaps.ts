// `wearSwaps`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { WearSwapsOptions } from '../wearSwaps';

/** Gear put on and taken off by drag with the inventory full or one cell free. */
export async function wearSwaps(lab: Lab, command: WearSwapsOptions): Promise<Report> {
  const { wearSwaps: measure } = await import('../wearSwaps');
  return measure(lab, command);
}
