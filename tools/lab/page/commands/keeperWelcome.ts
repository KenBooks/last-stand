// Bertram's first conversation, played on a fresh page.
import type { Lab, Report } from '../lab';

/** Play the welcome, then return to the bar. */
export async function keeperWelcome(lab: Lab, options: { canary: boolean; film: boolean }): Promise<Report> {
  const { meetKeeper } = await import('../keeperWelcome');
  return meetKeeper(lab, options);
}
