// `minimapHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** What `lab minimap` asks: the stands whose name holds `only` (all of them when empty). */
export interface MinimapCommand {
  only: string;
  /** the minimap's column put away at each stand, which every stand must catch */
  canary: boolean;
}

/** `lab minimap`: the minimap pictured close up at a round of stands, a line a stand. */
export async function minimapHere(lab: Lab, command: MinimapCommand): Promise<Report> {
  const { minimapPictures } = await import('../minimapPictures');
  const { lines, problems, moments } = await minimapPictures(lab, command.only, command.canary);
  const head = `the minimap: ${lines.length} stands`;
  return { text: [head, ...lines].join('\n'), problems, moments };
}
