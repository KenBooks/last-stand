// `spotViews`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { SpotViewsOptions } from '../spotViews';

/** Every curio display spot as its dialog's camera shows it, at every screen. */
export async function spotViews(lab: Lab, command: SpotViewsOptions): Promise<Report> {
  const { spotViews: measure } = await import('../spotViews');
  return measure(lab, command);
}
