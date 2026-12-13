// Hollis's reward stays below the records, whether the board is empty or full.
import type { Sheet } from './kit/sheet';
import { SHORT } from './controlsSheet';

const ICON: [number, number] = [62, 75];

export const WAR_REWARD_SHEET: Sheet = [
  { at: '#war-reward', flex: true,
    box: { direction: 'column', gap: 11, padding: [14, 14], border: 1 },
    look: { fill: ['#28231e', '#191916'], border: '#564630' } },
  { at: '#war-reward.ready', look: { fill: ['#42341e', '#1e1913'], border: '#c49856' } },
  { at: '.wr-top', flex: true, box: { direction: 'row', alignItems: 'center', gap: 12 } },
  { at: '.wr-icon', flex: true, box: { width: ICON[0], height: ICON[1], shrink: 0 } },
  { at: '.wr-icon svg', picture: ICON },
  { at: '.wr-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 4, grow: 1, minWidth: 0 } },
  { at: '.wr-kicker', text: { size: 10, spacing: 2, upper: true, color: '#dfba79' } },
  { at: '.wr-name', text: { face: 'display', size: 17, color: '#fff0cf', line: 1.12, align: 'start' } },
  { at: '.wr-count', text: { size: 13, color: '#ead0a3', align: 'start' } },
  { at: '#war-reward.done .wr-count', text: { color: '#a7dbc5' } },
  { at: '.wr-line', text: { size: 13, line: 1.25, color: '#d4cfc3', align: 'start' } },
  { at: '.wr-pips', flex: true, box: { direction: 'row', gap: 4 } },
  { at: '.wr-pip', box: { height: 5, basis: 0, grow: 1, minWidth: 0 }, look: { fill: '#494137' } },
  { at: '.wr-pip.on', look: { fill: '#edc477' } },
  { at: '#war-reward', when: SHORT, box: { gap: 6, padding: [8, 10] } },
];
