// `storeCells`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { StoreCellsOptions } from '../storeCells';

/** Moves each way, a load and a bank at the chest: every other item stays in its cell. */
export async function storeCells(lab: Lab, command: StoreCellsOptions): Promise<Report> {
  const { storeCells: measure } = await import('../storeCells');
  return measure(lab, command);
}
