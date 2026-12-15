// The kit draws the two rails. The empty hit cells line up with the physical cards in the tavern.
import type { Sheet } from '../../kit/sheet';
import { ACCENT, FRAME, INK } from '../../kit/theme';
import { uiScales } from '../../scale';
import { windowShare } from '../../modalSheet';
import { grid } from './board';
import { SIDE } from '../../../data/wordwatch';

const tight = () => innerHeight < 480 || innerWidth < 600;
const font = () => Math.max(20, (innerHeight < 480 ? 12 : 14) / uiScales.ui);
const bar = () => Math.min(innerHeight * 0.149, 108 * uiScales.ui) / uiScales.ui;
const rail = () => Math.max(bar(), (innerHeight < 480 ? 52 : 66) / uiScales.ui);
const text = () => ({ size: font(), line: 1.05, weight: 600, color: INK, align: 'center' as const });
const frame = { fill: 'rgba(10,27,31,.965)', border: FRAME };
export const WORDWATCH: Sheet = [
  { at: '#wordwatch', look: { fill: 'rgba(0,0,0,0)' }, text },
  { at: '.ww-top, .ww-bottom', flex: true, box: () => ({ position: 'absolute', width: windowShare(1).w,
    height: rail(), direction: 'column', alignItems: 'center', justify: 'center', gap: tight() ? 1 : 5,
    border: [1, 0] }), look: frame },
  { at: '.ww-top', box: { inset: [0, 0, 'auto', 0] } },
  { at: '.ww-bottom', box: { inset: ['auto', 0, 0, 0] } },
  { at: '.ww-row', flex: true, box: () => ({ direction: 'row', width: Math.min(windowShare(0.96).w, 1050),
    alignItems: 'center', gap: tight() ? 4 : 12, justify: 'center' }) },
  { at: '.ww-title, .ww-hint, .ww-word', box: { basis: 0, grow: 1, minWidth: 0 } },
  { at: '.ww-title, .ww-heading', text: () => ({ face: 'display', size: Math.max(26, 15 / uiScales.ui), color: ACCENT, weight: 700 }) },
  { at: '.ww-ready', text: () => ({ ...text(), size: font() - 1, whole: false }) },
  { at: '.ww-score', text: () => ({ ...text(), size: Math.min(font(), innerWidth / (26 * uiScales.ui)), color: '#ffdb9f' }) },
  { at: '.ww-turn', text: () => ({ ...text(), color: '#ffda94', size: font() + 2 }) },
  { at: '.ww-button, .ww-word', box: () => ({ border: 1, padding: [2, tight() ? 6 : 18], shrink: 0,
    height: Math.max(42, (innerHeight < 480 ? 30 : 37) / uiScales.ui), alignItems: 'center', justify: 'center' }),
    look: { fill: '#213e42', border: '#a48d5d', radius: 9 }, text },
  { at: '.ww-button', hover: { look: { fill: '#35575b', border: ACCENT } } },
  { at: '.ww-go, .ww-back', look: { fill: '#81431e', border: ACCENT }, text: { color: '#ffe5aa' } },
  { at: '.ww-word', look: { fill: '#090805' }, text: { align: 'start' } },
  { at: '.ww-grid', flex: true, box: () => ({ direction: 'column', width: grid().w / uiScales.ui,
    height: grid().h / uiScales.ui }) },
  { at: '.ww-line', flex: true, box: { direction: 'row', basis: 0, grow: 1 } },
  { at: '.ww-card', box: () => ({ width: grid().w / SIDE / uiScales.ui, height: grid().h / SIDE / uiScales.ui }) },
  { at: '.ww-seats', flex: true, box: () => ({ direction: 'column', alignItems: 'center', gap: tight() ? 3 : 10,
    border: 2, padding: tight() ? 5 : 18, width: Math.min(640, windowShare(0.92).w) }),
    look: { ...frame, radius: 14 } },
  { at: '.ww-roles, .ww-orders', flex: true, box: () => ({ direction: 'column', gap: tight() ? 3 : 8, width: '100%' }) },
  { at: '.ww-role, .ww-order', box: { width: '100%' } },
  { at: '.ww-role.sun, .ww-turn.sun', text: { color: '#ffcc82' } },
  { at: '.ww-role.moon, .ww-turn.moon', text: { color: '#9adfff' } },
  { at: '.ww-role.mine', look: { fill: '#365446', border: '#ffe9aa' } },
  { at: '.ww-end', look: { fill: '#732e22' } },
  { at: '.ww-cover', flex: true, box: { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' },
    look: { fill: 'rgba(5,4,6,.76)' } },
  { at: '.ww-sheet', flex: true, scrolls: true, box: () => ({ direction: 'column', gap: 12, overflow: 'scroll',
    border: 2, width: Math.min(680, windowShare(0.94).w), maxHeight: windowShare(0.94).h, padding: tight() ? 12 : 24 }),
    look: { fill: '#102528', border: FRAME } },
  { at: '.ww-sheet > *', box: { shrink: 0 } },
  { at: '.ww-info', flex: true, box: { direction: 'column', gap: 8 } },
  { at: '.ww-info > div', box: { shrink: 0 }, text: () => ({ ...text(), weight: 500, whole: false, align: 'start', line: 1.2 }) },
  { at: '.ww-info > .ww-ink', text: { color: ACCENT } },
  { at: '#wordwatch.typing .ww-bottom', box: () => ({ inset: [rail(), 0, 'auto', 0] }) },
];
