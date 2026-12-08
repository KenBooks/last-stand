// `houseBar`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { HouseBarOptions } from '../houseBar';

/** `lab housebar`: the loading bar of a house entered the first time, as drawn. */
export async function houseBar(lab: Lab, command: HouseBarOptions): Promise<Report> {
  const { houseBar: measure } = await import('../houseBar');
  return measure(lab, command);
}
