// `barShow`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { BarShowOptions } from '../barShow';

/** `lab barshow`: the bottom bar's pixels frame by frame after it's shown anew, cold and again. */
export async function barShow(lab: Lab, command: BarShowOptions): Promise<Report> {
  const { barShow: measure } = await import('../barShow');
  return measure(lab, command);
}
