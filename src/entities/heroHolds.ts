// What holds a hero that a boss's own module knows of (the Rootmother's cage, entities/rootCage.ts), asked by the HUD's
// status row (ui/statusRow.ts). A module that imports nothing: a boss's code loads with its wave (entities/bosses.ts),
// and the HUD importing it would have put it in the page's first chunk. Each boss's module sets its own as it loads.
import type { Player } from './player';

export const heroHolds: {
  /** whether hero `p` stands in a shut root cage (none until the Rootmother's code has loaded) */
  caged(p: Player): boolean;
} = { caged: () => false };
