// `curioSaves`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CurioSavesOptions } from '../curioSaves';

/** The save slot's curios after each thing a player does: owned and arranged as last kept. */
export async function curioSaves(lab: Lab, command: CurioSavesOptions): Promise<Report> {
  const { curioSaves: measure } = await import('../curioSaves');
  return measure(lab, command);
}
