// The Trials' card drawn by the engine (ui/kit's sheet; #973), rule for rule from `_trials.scss`: the Waking Stone's
// card in the modals' frame, cold blue for the stone's light, its reward's seal and progress for this save, the class's
// trial, what waits below, what it earns, the note that one is under way, and Begin and Leave (a finger's height on
// touch). The page's `#trials` is `trials.ts`'s markup, written and listened to there as before. Sizes are px of the
// lobby's scale.
import { paintIcon } from '../skillEarned/skillEarnedSheet';
import { SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { INK, INK_DIM } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';

/** the stone's cold blue, for the card's ring and its kicker */
const STONE_BLUE = 'rgba(111,216,255,.75)';
/** the picture's size (px), and on a short screen */
const artSide = (): number => SHORT() ? 48 : 88;
const WIDTH = 490;

const CARD: Sheet = [
  { at: '#trials .tr-box', box: () => ({ width: Math.min(WIDTH, windowShare(1).w - 24), alignItems: 'center',
    gap: SHORT() ? 3 : 7, padding: SHORT() ? [8, 14] : [18, 16] }), ring: STONE_BLUE },
  { at: '.tr-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#8fe4ff' } },
  { at: '.tr-art', paint: paintIcon, box: () => ({ width: artSide(), height: artSide() }) },
  { at: '.tr-name', text: () => ({ face: 'display', weight: 900, size: 22, line: 1.15, color: accent() }) },
  { at: '.tr-says', text: () => ({ size: SHORT() ? 13 : 15, line: 1.4, color: INK, align: 'center' }) },
  { at: '.tr-who', text: { size: 13, line: 1.4, italic: true, color: INK_DIM, align: 'center' } },
  { at: '.tr-earn', text: { face: 'body', weight: 600, size: 13, line: 1.35, color: '#9fffe8', align: 'center' } },
  { at: '.tr-progress', box: { margin: [4, 0, 0, 0] },
    text: { size: 12, weight: 700, line: 1.25, upper: true, spacing: 1, color: '#a7dcea' } },
  { at: '.tr-roster', flex: true, box: { direction: 'column', alignSelf: 'stretch', gap: 2 } },
  { at: '.tr-row', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 6,
    padding: SHORT() ? [2, 6] : [4, 7], border: 1 }), look: { fill: '#181818', border: '#373335', radius: 3 },
    text: { size: 13, line: 1.18, color: INK_DIM } },
  { at: '.tr-row.current', look: { fill: '#13262c', border: '#528797' } },
  { at: '.tr-icon', paint: paintIcon, box: () => ({ width: SHORT() ? 23 : 30, height: SHORT() ? 23 : 30, shrink: 0 }) },
  { at: '.tr-class', box: { width: 57 }, text: { weight: 700, color: INK, align: 'start' } },
  { at: '.tr-result', box: { width: 74 }, text: { align: 'start' } },
  { at: '.tr-skill', box: { grow: 1, shrink: 1 }, text: { align: 'end' } },
  { at: '.tr-row .won', text: { color: '#9fffe8' } },
  { at: '.tr-shut', box: { margin: [2, 0, 0, 0], padding: [6, 10], border: 1 },
    look: { fill: 'rgba(20,40,52,.6)', border: 'rgba(111,216,255,.4)', radius: 3 },
    text: { size: 13, line: 1.35, color: '#cfefff', align: 'center' } },
  { at: '.tr-buttons', flex: true, box: { direction: 'row', gap: 10, justify: 'center', margin: [6, 0, 0, 0],
    shrink: 0 } },
  { at: '.tr-buttons .btn', box: () => ({ minWidth: 112, minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** The Trials' card drawn by the engine from now on, the page's own out of sight. */
export function drawTrials(): void {
  drawModal('trials', CARD);
}
