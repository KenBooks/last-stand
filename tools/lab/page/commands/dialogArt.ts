import type { Lab, Report } from '../lab';

export async function dialogArt(lab: Lab, options: { canary: boolean; film: boolean }): Promise<Report> {
  return (await import('../dialogArt')).checkDialogArt(lab, options);
}
