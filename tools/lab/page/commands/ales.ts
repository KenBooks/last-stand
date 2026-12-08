// `ales`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** The tavern's beers drunk, and each one's 5% measured in a run. */
export async function ales(lab: Lab, command: { canary: boolean }): Promise<Report> {
  const { ales: measure } = await import('../ales');
  return measure(lab, command);
}
