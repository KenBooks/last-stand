// `marks`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { MarksOptions } from '../marks';

/** `lab marks`: a skill's mark on the ground where it landed, with the marks and without them, then gone. */
export async function marks(lab: Lab, command: MarksOptions): Promise<Report> {
  const { marks: marksRound } = await import('../marks');
  return marksRound(lab, command);
}
