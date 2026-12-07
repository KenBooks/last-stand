// An artifact found drawn by the engine (ui/kit's sheet; #973), rule for rule from `_artifact.scss`: Hollis's
// circlet in the modals' frame, gold for a reward, its picture (the page's inline SVG, drawn), its name, what it does,
// where it's kept and the hunt complete, and its button (a finger's height on touch). The page's `#artifact` is
// `artifact.ts`'s markup, written and listened to there as before. Sizes are px of the lobby's scale.
import { SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { drawModal, finger } from '../../modalSheet';
import { INK, INK_DIM } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';

/** the picture's size (px), and on a short screen */
const ART: [number, number] = [240, 144];
const ART_SHORT: [number, number] = [160, 96];

const CARD: Sheet = [
  { at: '#artifact .af-box', box: () => ({ width: 420, alignItems: 'center', gap: SHORT() ? 4 : 8,
    padding: SHORT() ? [12, 26] : [22, 26] }), ring: 'rgba(255,200,90,.9)' },
  { at: '.af-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#ffc85a' } },
  { at: '.af-art', picture: () => (SHORT() ? ART_SHORT : ART),
    box: () => ({ width: (SHORT() ? ART_SHORT : ART)[0], height: (SHORT() ? ART_SHORT : ART)[1] }) },
  { at: '.af-name', text: () => ({ face: 'display', weight: 900, size: 24, line: 1.15, color: accent() }) },
  { at: '.af-does', text: { size: 15, line: 1.4, color: INK, align: 'center' } },
  { at: '.af-where', text: { size: 13, line: 1.4, italic: true, color: INK_DIM, align: 'center' } },
  { at: '.af-quest', box: { margin: [4, 0, 0, 0] }, text: { face: 'body', weight: 600, size: 12, line: 1.3,
    spacing: 0.7, upper: true, color: '#9fe6a0', align: 'center' } },
  { at: '.af-ok', box: () => ({ margin: [6, 0, 0, 0], minWidth: 160,
    minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** The artifact's card drawn by the engine from now on, the page's own out of sight. */
export function drawArtifact(): void {
  drawModal('artifact', CARD);
}
