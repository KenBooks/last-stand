// tools/lab `odo`'s read of Odo's hands against his open ledger (#1068, from play: "his right hand rests on his open
// ledger and goes into the book a little: the palm and fingers sink below the pages"): every point of both hands'
// skin and nails as drawn (`odoHands.ts`), against the ledger's solids where it lies (odoLife.ts `ledgerDepth`: its
// pages' block under their curve, its cover).
import { Vec3 } from './sceneApi.ts';
import type { Odo } from '../../../src/entities/models/merchant';
import { ledgerDepth } from '../../../src/entities/models/odoLife';
import { deepestOf, handSkin, type Into } from './odoHands';

/** how far into the ledger any point of a hand may go (m) */
export const INTO_LEDGER_MOST = 0.002;

/** How far Odo's hands go into his ledger now, their skin as drawn. `sunk` (m) lowers his hands into it, the
 *  canary's plant. A point under the ledger's foot is in the counter, which `lab odo`'s counter check reads. */
export function handsIntoLedger(odo: Odo, sunk = 0): Into {
  const book = odo.life.shop.book;
  const lowered = new Vec3();
  const depthOf = (at: Vec3): number => {
    lowered.copy(at).setY(at.y - sunk);
    return lowered.y < book.at.y ? 0 : ledgerDepth(book, lowered);
  };
  const over = (at: Vec3): string => `, ${((at.y - sunk - book.at.y) * 1000).toFixed(1)} mm over the counter`;
  return deepestOf(handSkin(odo), depthOf, over);
}
