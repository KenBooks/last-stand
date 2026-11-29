// `crowdDrag`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { DragOptions } from '../crowdDrag';

/**
 * `lab drag`: a hero moving through foes (the crowd's drag, the spin's energy, its knockback, a small foe's swing
 * following him) and the foes keeping their own room (no blob, round a brute, their bodies, the cost).
 */
export async function crowdDrag(lab: Lab, command: DragOptions): Promise<Report> {
  const { crowdDrag: measure } = await import('../crowdDrag');
  return measure(lab, command);
}
