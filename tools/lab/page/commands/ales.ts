// `ales`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** Foxrun Red bought, drunk and its walking pace timed in a run. */
export async function ales(lab: Lab, command: { canary: boolean }): Promise<Report> {
  const { ales: measure } = await import('../ales');
  return measure(lab, command);
}
