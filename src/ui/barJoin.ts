// Keep both ends of the rail in the same atlas coordinates for the entire slide,
// including rest. Swapping the cropped Q for another frame on the last tick
// changed its bevel's lighting and subpixel alignment.
import { Panel } from './kit/panel';
import { BOOK_EXTRA, SLOT_FRAME, SLOT_GAP, slotsName, slotsWide } from './barPieces.ts';
import type { SculptedPictures } from './barSculptArt';

export function makeJoin(layer: Panel, groups: number[], art: SculptedPictures) {
  const frame = (parent: Panel, book: boolean, offset = 0) => {
    const panel = new Panel(parent, { position: 'absolute', inset: [0, 'auto', 'auto', -offset] });
    art.show(panel, slotsName(groups, book));
    return panel.paintedUnshown(true);
  };
  if (groups.length !== 2) {
    const combat = frame(layer, false);
    const book = frame(layer, true);
    return (clasp: number) => {
      combat.show(clasp < 0.5);
      book.show(clasp >= 0.5);
    };
  }
  const start = slotsWide([groups[0]]);
  const end = start + SLOT_GAP;
  const left = new Panel(layer, {
    position: 'absolute', inset: [0, 'auto', 0, 0], width: start, overflow: 'hidden',
  });
  const right = new Panel(layer, {
    position: 'absolute', inset: [0, 0, 0, 'auto'], width: slotsWide(groups) - end, overflow: 'hidden',
  });
  frame(left, false);
  frame(right, false, end);
  // Lap the crop onto the two opaque rims so fractional screen scales cannot open a hairline.
  const lap = 1;
  const crop = (open: boolean) => {
    const panel = new Panel(layer, {
      position: 'absolute', inset: [0, 'auto', 0, start - lap],
    }, { keepsTexts: true });
    art.clasp(panel, slotsName(groups, open), start - lap, SLOT_GAP + 2 * lap + (open ? BOOK_EXTRA : 0));
    return panel;
  };
  const diamond = crop(false);
  const socket = crop(true);

  return (clasp: number) => {
    const width = SLOT_GAP + 2 * lap + BOOK_EXTRA * clasp;
    diamond.style({ width });
    socket.style({ width });
    // Cover the stud before it stretches too far, keeping solid metal under the transition.
    const mix = Math.min(1, Math.max(0, (clasp - 0.04) / 0.38));
    socket.look({ opacity: mix });
    diamond.look({ opacity: Math.min(1, 2 * (1 - mix)) });
  };
}
