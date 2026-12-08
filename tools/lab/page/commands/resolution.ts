// `resolution`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { ResolutionOptions } from '../resolution';
import type { Lab, Report } from '../lab';

/** The pause menu's Resolution drawn as it says at every quality level, Auto the level's own share. */
export async function resolution(lab: Lab, command: ResolutionOptions): Promise<Report> {
  const { resolution: measure } = await import('../resolution');
  return measure(lab, command);
}
