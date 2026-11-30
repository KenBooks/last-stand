// `snarebloom`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { SnarebloomOptions } from '../snarebloom';

/** `lab snarebloom`: the Snarebloom Arrow loosed at a pack at full draw and at a tap, and at a husk beside him; a
 *  rooted foe that moves, a hold off its kind's time, a rooted foe not taking more, or one that never strikes are
 *  problems. */
export async function snarebloom(lab: Lab, command: SnarebloomOptions): Promise<Report> {
  const { snarebloom: measure } = await import('../snarebloom');
  return measure(lab, command);
}
