// `dragLifts`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { DragLiftOptions } from '../dragLifts';

/** An item dragged as a hand takes it, and a pick-up worn in an empty slot with the inventory full. */
export async function dragLifts(lab: Lab, command: DragLiftOptions): Promise<Report> {
  const { dragLifts: measure } = await import('../dragLifts');
  return measure(lab, command);
}
