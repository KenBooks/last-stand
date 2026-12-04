// `sparkle`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { SparkleOptions } from '../sparkle';
import type { Lab, Report } from '../lab';

/** Every place's glossy things read as he walks and strafes past them: none may sparkle. */
export async function sparkle(lab: Lab, command: SparkleOptions): Promise<Report> {
  const { sparkle: measure } = await import('../sparkle');
  return measure(lab, command);
}
