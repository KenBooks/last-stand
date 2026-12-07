// `navField`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { NavFieldOptions } from '../navField';

/** `lab navfield`: the foes' flow fields hashed and their making timed, in each biome. */
export async function navField(lab: Lab, command: NavFieldOptions): Promise<Report> {
  const { navField: navFieldOf } = await import('../navField');
  return navFieldOf(lab, command);
}
