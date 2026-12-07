// `levelCost`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { LevelCostOptions } from '../levelCost';
import type { Lab, Report } from '../lab';

/** What some of the booted level's settings take of the frame on the GPU, in turns within one page. */
export async function levelCost(lab: Lab, command: LevelCostOptions): Promise<Report> {
  const { levelCost: measure } = await import('../levelCost');
  return measure(lab, command);
}
