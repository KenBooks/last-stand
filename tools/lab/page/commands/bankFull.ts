// `bankFull`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { BankFullOptions } from '../bankFull';

/** Load and bank with full stores to verify the weakest alone go, the rest kept in order, and zero ground drops. */
export async function bankFull(lab: Lab, command: BankFullOptions): Promise<Report> {
  const { bankFull: measure } = await import('../bankFull');
  return measure(lab, command);
}
