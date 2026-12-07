// `upscale`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { UpscaleOptions } from '../upscale';
import type { Lab, Report } from '../lab';

/** A scene drawn at a share of the screen's pixels as it's laid onto the screen, against the frame drawn whole. */
export async function upscale(lab: Lab, command: UpscaleOptions): Promise<Report> {
  const { upscale: measure } = await import('../upscale');
  return measure(lab, command);
}
