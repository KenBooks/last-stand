import type { Lab, Report } from '../lab';

export async function hallGlide(lab: Lab, command: { film: boolean; canary: boolean }): Promise<Report> {
  const { glide } = await import('../hallGlide');
  return glide(lab, command);
}
