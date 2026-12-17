// `rainBoss`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { RainBossOptions } from '../rainBoss';

/** `lab rainboss`: Hailfletch held over each boss; more arrows a volley than its ground's share of the shower, or
 *  none, are problems. */
export async function rainBoss(lab: Lab, command: RainBossOptions): Promise<Report> {
  const { rainBoss: rainBossRound } = await import('../rainBoss');
  return rainBossRound(lab, command);
}
