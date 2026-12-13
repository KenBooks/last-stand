// The medallion, its charge and the next step. A compact version keeps the whole reward on short screens.
import type { Sheet } from './kit/sheet';
import { SHORT } from './controlsSheet';
import { paintPendant } from './warTableEmblems';

const ICON: [number, number] = [92, 106];
const SMALL: [number, number] = [73, 84];

export const WAR_REWARD_SHEET: Sheet = [
  { at: '#war-reward', flex: true, box: { direction: 'column', gap: 7, padding: [10, 12], border: [1, 0] },
    look: { fill: ['#222630', '#111921'], border: '#61563e' } },
  { at: '#war-reward.ready', look: { fill: ['#302a20', '#14191d'], border: '#ac8954' } },
  { at: '#war-reward.done', look: { fill: ['#183039', '#101820'], border: '#4e8585' } },
  { at: '.wr-top', flex: true, box: { direction: 'row', alignItems: 'center', gap: 12 } },
  { at: '.wr-icon', flex: true, box: { width: ICON[0], height: ICON[1], shrink: 0 } },
  { at: '.wr-pendant', flex: true, box: { width: ICON[0], height: ICON[1] }, paint: paintPendant,
    enters: { time: 0.28, opacity: 0.2, shift: [0, -4] } },
  { at: '.wr-pendant svg', apart: true },
  { at: '.wr-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 6, grow: 1, minWidth: 0 } },
  { at: '.wr-kicker', text: { size: 12, spacing: 2, upper: true, color: '#dfba79' } },
  { at: '.wr-name', text: { face: 'display', size: 20, color: '#fff0cf', line: 1.12, align: 'start' } },
  { at: '.wr-line', text: { size: 15, line: 1.16, color: '#bce4ed', align: 'start' } },
  { at: '.wr-charge', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'between', gap: 9 } },
  { at: '.wr-pips', flex: true, box: { direction: 'row', grow: 1, justify: 'between', alignItems: 'center' } },
  { at: '.wr-pips svg', picture: [18, 18] },
  { at: '.wr-count', box: { shrink: 0 }, text: { size: 16, weight: 600, color: '#f4dfb5' } },
  { at: '.wr-next', text: { size: 16, color: '#dedbd0', align: 'center' } },
  { at: '#war-reward.ready .wr-next', text: { color: '#ffdb97' } },
  { at: '#war-reward', when: SHORT, box: { gap: 5, padding: [6, 10] } },
  { at: '.wr-icon', when: SHORT, box: { width: SMALL[0], height: SMALL[1] } },
  { at: '.wr-pendant', when: SHORT, box: { width: SMALL[0], height: SMALL[1] } },
  { at: '.wr-text', when: SHORT, box: { gap: 3 } },
  { at: '.wr-name', when: SHORT, text: { size: 17 } },
  { at: '.wr-line, .wr-count, .wr-next', when: SHORT, text: { size: 14 } },
  { at: '.wr-kicker', when: SHORT, text: { size: 11 } },
];
