import type { Villager } from '../../../../src/chess/villagers';
import type { Lab, Report } from '../lab';

export async function chessExit(lab: Lab, options: { id: Villager; canary: boolean }): Promise<Report & { clips: Record<string, string> }> {
  const { filmExit } = await import('../chessExit');
  return filmExit(lab, options.id, options.canary);
}
