// The lab's daylight comparison.
import type { Lab, Report } from '../lab';
import type { DaylightOptions } from '../daylight';

/** Compare the light without moving the sun, the camera or the hero. */
export async function daylight(lab: Lab, options: DaylightOptions): Promise<Report> {
  const { compareDaylight } = await import('../daylight');
  return compareDaylight(lab, options);
}
