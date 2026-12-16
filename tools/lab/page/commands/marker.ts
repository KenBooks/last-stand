// `marker`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { MarkerOptions } from '../marker';
import type { Lab, Report } from '../lab';

/** Hailfletch held over the shoulder, its marker read each frame (and filmed). */
export async function marker(lab: Lab, command: MarkerOptions): Promise<Report> {
  const { measureMarker } = await import('../marker');
  return measureMarker(lab, command);
}
