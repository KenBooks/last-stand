// A pendant at the edge of the map. Keep the anchor fixed as its details unfold above it.
import type { Sheet } from './kit/sheet';
import { footer } from './warTableMotion';
import { brassButton } from './gearTrim';
import { SHORT } from './controlsSheet';
import { paintPendant } from './warTableEmblems';

const ICON: [number, number] = [80, 92];
const SMALL: [number, number] = [62, 72];

export const WAR_REWARD_SHEET: Sheet = [
  { at: '#war-reward', flex: true, box: () => ({ position: 'absolute', direction: 'column', alignItems: 'end',
      inset: ['auto', 22, footer() + 12, 'auto'] }) },
  { at: '.wr-details', flex: true, paint: brassButton, box: { direction: 'column', width: 300, padding: [14, 16], gap: 7 },
    look: { fill: ['#312112', '#120e09'], shadow: { blur: 16, color: '#000' } },
    enters: { time: 0.18, opacity: 0, shift: [0, 5] } },
  { at: '#vcard:not(.war-gift) .wr-details', box: { display: 'none' } },
  { at: '.wr-icon', flex: true, box: { width: ICON[0], height: ICON[1], shrink: 0 } },
  { at: '.wr-pendant', flex: true, box: { width: ICON[0], height: ICON[1] }, paint: paintPendant,
    enters: { time: 0.28, opacity: 0.2, shift: [0, -4] } },
  { at: '.wr-pendant svg', apart: true },
  { at: '.wr-kicker', text: { size: 12, spacing: 2, upper: true, color: '#dfba79' } },
  { at: '.wr-name', text: { face: 'display', size: 20, color: '#fff0cf', line: 1.12, align: 'center' } },
  { at: '.wr-line', text: { size: 15, line: 1.16, color: '#bce4ed', align: 'center' } },
  { at: '.wr-charge', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'between', gap: 9 } },
  { at: '.wr-pips', flex: true, box: { direction: 'row', grow: 1, justify: 'between', alignItems: 'center' } },
  { at: '.wr-pips svg', picture: [18, 18] },
  { at: '.wr-count', box: { shrink: 0 }, text: { size: 16, weight: 600, color: '#f4dfb5' } },
  { at: '.wr-next', text: { size: 16, color: '#dedbd0', align: 'center' } },
  { at: '#war-reward.ready .wr-next', text: { color: '#ffdb97' } },
  { at: '.wr-details', when: SHORT, box: { gap: 5, padding: [6, 10] } },
  { at: '.wr-icon', when: SHORT, box: { width: SMALL[0], height: SMALL[1] } },
  { at: '.wr-pendant', when: SHORT, box: { width: SMALL[0], height: SMALL[1] } },
  { at: '.wr-name', when: SHORT, text: { size: 17 } },
  { at: '.wr-line, .wr-count, .wr-next', when: SHORT, text: { size: 14 } },
  { at: '.wr-kicker', when: SHORT, text: { size: 11 } },
];
