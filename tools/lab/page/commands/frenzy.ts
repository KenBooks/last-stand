// `frenzy`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** The berserker's Frenzy rules on the hero as the game plays him: blows taken, Wrath, Bloodrush, regeneration. */
export async function frenzy(lab: Lab, command: import('../frenzy').FrenzyOptions): Promise<Report> {
  const { frenzy: measure } = await import('../frenzy');
  return measure(lab, command);
}
