import type { Lab, Report } from '../lab';

export async function audioLoad(lab: Lab): Promise<Report> {
  const { checkAudioLoad } = await import('../audioLoad');
  return checkAudioLoad(lab);
}
