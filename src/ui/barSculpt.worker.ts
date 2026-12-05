// Makes the bottom bar's sculpted pieces off the main thread (`barSculptArt.ts` asks, `barPieces.ts` makes): the
// page sends a piece's name and the screen's pixels a px of the HUD, and gets its pixels back.
import { sculptPiece, type PieceName } from './barPieces.ts';

/** What the page asks for. */
interface Asked { name: PieceName; ratio: number }

self.onmessage = (e: MessageEvent<Asked>) => {
  const { name, ratio } = e.data;
  const piece = sculptPiece(name, ratio);
  self.postMessage({ name, ratio, ...piece }, { transfer: [piece.pixels.buffer] });
};
