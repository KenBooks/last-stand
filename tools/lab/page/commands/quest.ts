// `quest`, which the command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** Hollis's lost-parchment hunt end to end, from the wave-10 gate to the circlet's pace. */
export async function quest(lab: Lab, command: { canary: boolean; card?: boolean }): Promise<Report> {
  // (the measure loads branch-only game modules: on main's side of an A/B it cannot load, and stays green)
  const loaded: { quest: typeof quest } | null = await import('../quest').catch(() => null);
  if (!loaded) return { text: 'not in this tree', problems: [] };
  return loaded.quest(lab, command);
}
