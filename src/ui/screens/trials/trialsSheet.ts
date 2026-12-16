// The Waking Stone's card. Keep the page mirror in _trials.scss at the same sizes.
import { paintIcon } from '../skillEarned/skillEarnedSheet';
import { SHORT, TOUCH } from '../../controlsSheet';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { INK } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';
import { TRIAL_SEAL } from './trialSeal';

const CARD: Sheet = [
  { at: '#trials .tr-box', box: () => ({ width: Math.min(564, windowShare(1).w - 24), alignItems: 'center',
    gap: SHORT() ? 3 : 7, padding: SHORT() ? [9, 18] : [22, 24] }),
    look: { fill: ['#102330', '#090e16'] }, ring: '#987d51', brackets: true },
  { at: '.tr-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#8fe4ff' } },
  { at: '.tr-name', text: () => ({ face: 'display', weight: 900, size: SHORT() ? 22 : 25, line: 1.2,
    color: '#ffe0a3', align: 'center' }) },
  { at: '.tr-who', text: { size: 16, line: 1.3, color: INK, align: 'center' } },
  ...TRIAL_SEAL,
  { at: '.tr-art', paint: paintIcon, box: () => SHORT() ? { width: 56, height: 56 } : { width: 92, height: 92 } },
  { at: '.tr-earn', text: { face: 'display', weight: 700, size: 17, line: 1.2, color: '#97f1e4', align: 'center' } },
  { at: '.tr-says', text: { size: 15, line: 1.3, color: '#cfdfeb', align: 'center' } },
  { at: '.tr-record', flex: true, box: () => ({ direction: 'row', alignSelf: 'stretch', alignItems: 'center',
    gap: 12, margin: [SHORT() ? 4 : 12, 0, 0, 0] }),
    text: { size: 13, weight: 700, line: 1.25, upper: true, spacing: 1, color: '#a7dcea' } },
  { at: '.tr-rule', box: { grow: 1, height: 1 }, look: { fill: '#47616c' } },
  { at: '.tr-roster', flex: true, box: { direction: 'column', alignSelf: 'stretch', gap: 3 } },
  { at: '.tr-row', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 9,
    padding: SHORT() ? [2, 9] : [5, 10], border: 1 }), look: { fill: '#101c27', border: '#293d49', radius: 3 },
    text: { size: 14, line: 1.2, color: '#aec1ce' } },
  { at: '.tr-row.current', look: { fill: ['#1b4052', '#122d3c'], border: '#69bfd3' } },
  { at: '.tr-icon', paint: paintIcon, box: () => ({ width: SHORT() ? 24 : 32, height: SHORT() ? 24 : 32, shrink: 0 }) },
  { at: '.tr-class', box: { width: 65 }, text: { size: 15, weight: 700, color: INK, align: 'start' } },
  { at: '.tr-row.current .tr-class', text: { color: '#9bebff' } },
  { at: '.tr-result', box: { width: 80 }, text: { align: 'start' } },
  { at: '.tr-skill', box: { grow: 1, shrink: 1 }, text: { align: 'end' } },
  { at: '.tr-row .won', text: { color: '#9fffe8' } },
  { at: '.tr-shut', box: { margin: [2, 0, 0, 0], padding: [6, 10], border: 1 },
    look: { fill: 'rgba(20,40,52,.6)', border: 'rgba(111,216,255,.4)', radius: 3 },
    text: { size: 13, line: 1.35, color: '#cfefff', align: 'center' } },
  { at: '.tr-buttons', flex: true, box: { direction: 'row', gap: 10, justify: 'center', margin: [6, 0, 0, 0],
    shrink: 0 } },
  { at: '.tr-buttons .btn', box: () => ({ minWidth: 140, minHeight: TOUCH() ? finger(44) : undefined }) },
  { at: '.tr-begin', box: { minWidth: 230 }, look: { fill: ['#88602a', '#472d10'] } },
  { at: '.tr-leave', look: { fill: ['#263643', '#111c27'] }, ring: '#567181' },
];

/** The Trials' card drawn by the engine from now on, the page's own out of sight. */
export function drawTrials(): void {
  drawModal('trials', CARD);
}
