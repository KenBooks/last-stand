// `walkup`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { RoomId } from '../../../../src/data/houses';
import type { Lab, Report } from '../lab';

/** The walk up to each house's door asked for, its frames by their parts. */
export async function walkup(lab: Lab, command: { houses: RoomId[]; canary: boolean }): Promise<Report> {
  const { walkUpHouses: measure } = await import('../walkUp');
  return measure(lab, command);
}
