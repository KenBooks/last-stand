// The page entry point for `lab shownwhole`.
import { setTunes, type Lab, type Report } from '../lab';
import type { ShownWholeOptions } from '../shownWhole';

/** What a player does in the village (the bag, the window, the map, the pause menu), each frame's draws left out
 *  counted till it draws whole. */
export async function shownWhole(
  lab: Lab,
  options: ShownWholeOptions & { tune?: Record<string, number[]> },
): Promise<Report> {
  setTunes(options.tune ?? {});
  const { measureShownWhole } = await import('../shownWhole');
  return measureShownWhole(lab, options);
}
