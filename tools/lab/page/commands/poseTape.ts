// `poseTape`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab } from '../lab';
import type { PoseTapeOptions, PoseTapeReport } from '../poseTape';

/** `lab posetape`: every foe's pose written down as a wave comes at the hero. */
export async function poseTape(lab: Lab, options: PoseTapeOptions): Promise<PoseTapeReport> {
  const { poseTape: record } = await import('../poseTape');
  return record(lab, options);
}
