// `shop`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { ShopOptions } from '../shop';
import type { Lab, Report } from '../lab';

/** Odo's Wares: its goods pictured close up and as the player sees them, its cost and its hung things read. */
export async function shop(lab: Lab, command: ShopOptions): Promise<Report> {
  const { shop: measure } = await import('../shop');
  return measure(lab, command);
}
