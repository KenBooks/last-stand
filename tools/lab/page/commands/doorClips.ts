import type { Lab, Report } from '../lab';

/** Real-time walks to the shop, tavern and library exits with the local voices. */
export async function doorClips(lab: Lab): Promise<Report & { clips: Record<string, string> }> {
  const { recordDoors } = await import('../doorClips');
  return recordDoors(lab);
}
