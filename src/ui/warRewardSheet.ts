// A pendant at the edge of the map. Keep the anchor fixed as its details unfold above it.
import type { Sheet } from './kit/sheet';
import { footer } from './warTableMotion';
import { itemFrame } from './gearTrim';
import { SHORT } from './controlsSheet';
import { paintPendant } from './warTableEmblems';

const ICON: [number, number] = [80, 92];
const SMALL: [number, number] = [51, 60];

export const WAR_REWARD_SHEET: Sheet = [
  { at: '#war-reward', flex: true, box: () => ({ position: 'absolute', direction: 'column', alignItems: 'end',
      inset: ['auto', 22, footer() + 12, 'auto'] }) },
  { at: '.wr-details', flex: true, paint: itemFrame, box: { direction: 'column', width: 304, padding: [15, 18], gap: 8 },
    look: { fill: ['#211710', '#0b0808'], radius: 6, shadow: { blur: 24, y: 8, color: 'rgba(0,0,0,.9)' } },
    enters: { time: 0.18, opacity: 0, shift: [0, 5] } },
  { at: '#vcard:not(.war-gift) .wr-details', box: { display: 'none' } },
  { at: '.wr-icon', flex: true, box: { width: ICON[0], height: ICON[1], shrink: 0 } },
  { at: '.wr-pendant', flex: true, box: { width: ICON[0], height: ICON[1] }, paint: paintPendant,
    enters: { time: 0.28, opacity: 0.2, shift: [0, -4] } },
  { at: '.wr-pendant svg', apart: true },
  { at: '.wr-kicker', box: { padding: [0, 0, 6, 0], border: [0, 0, 1, 0] }, look: { border: '#755830' },
    text: { size: 12, spacing: 2, upper: true, color: '#dfba79' } },
  { at: '.wr-name', text: { face: 'display', size: 20, color: '#fff0cf', line: 1.12, align: 'center' } },
  { at: '.wr-line', text: { size: 15, line: 1.16, color: '#bce4ed', align: 'center' } },
  { at: '.wr-charge', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'between', gap: 9 } },
  { at: '.wr-pips', flex: true, box: { direction: 'row', grow: 1, justify: 'between', alignItems: 'center' } },
  { at: '.wr-pips svg', picture: [18, 18] },
  { at: '.wr-count', box: { shrink: 0 }, text: { size: 16, weight: 600, color: '#f4dfb5' } },
  { at: '.wr-next', text: { size: 16, color: '#dedbd0', align: 'center' } },
  { at: '#war-reward.ready .wr-next', text: { color: '#ffdb97' } },
  { at: '.wr-details', when: SHORT, box: { gap: 4, padding: [10, 14] } },
  { at: '#war-reward', when: SHORT, box: () => ({ inset: ['auto', 18, footer() + 6, 'auto'] }) },
  { at: '.wr-icon, .wr-pendant', when: SHORT, box: { width: SMALL[0], height: SMALL[1] } },
  { at: '.wr-name', when: SHORT, text: { size: 17 } },
  { at: '.wr-line, .wr-count, .wr-next', when: SHORT, text: { size: 14 } },
  { at: '.wr-kicker', when: SHORT, text: { size: 11 } },
];
