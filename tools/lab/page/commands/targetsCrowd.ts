// `targetsCrowd`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { CrowdOptions } from '../targetsCrowd';
import type { Lab, Report } from '../lab';

/** Every ranger skill held at a crowd round its aim, timed against idle frames. */
export async function targetsCrowd(lab: Lab, command: CrowdOptions): Promise<Report> {
  const { measureCrowd } = await import('../targetsCrowd');
  return measureCrowd(lab, command);
}
