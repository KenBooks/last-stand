// `knownLands`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { KnownLandsOptions } from '../knownLands';

/** `lab knownlands`: the library's chart of the Known Lands read where the player reads it, at every level. */
export async function knownLands(lab: Lab, command: KnownLandsOptions): Promise<Report> {
  const { knownLandsMeasure } = await import('../knownLands');
  return knownLandsMeasure(lab, command);
}
