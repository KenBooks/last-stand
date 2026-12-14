import type { Lab, Report } from '../lab';

/** The village and the shop in one take, with the music as mixed by the game. */
export async function shopClip(lab: Lab): Promise<Report & { clip: string }> {
  const { recordShop } = await import('../shopClip');
  return recordShop(lab);
}
