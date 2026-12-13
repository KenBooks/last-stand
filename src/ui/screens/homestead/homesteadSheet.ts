import { SHORT, TOUCH } from '../../controlsSheet';
import { finger, windowShare } from '../../modalSheet';
import { ACCENT, FRAME, HIGHLIGHT, INK, alpha } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';

export const HOME_SHEET: Sheet = [
  { at: '#homestead .home-box', box: () => ({ width: Math.min(490, windowShare(0.94).w),
    gap: SHORT() ? 6 : 12, padding: SHORT() ? [10, 16] : [22, 26, 14, 26] }) },
  { at: '.home-kicker', text: { size: 12, weight: 700, spacing: 3, color: ACCENT, align: 'center' } },
  { at: '.home-kicker', when: SHORT, box: { display: 'none' } },
  { at: '#home-title', text: () => ({ face: 'display', size: SHORT() ? 20 : 25, color: INK, align: 'center' }) },
  { at: '#home-rows', flex: true, box: { direction: 'column', gap: 5, margin: [4, 0] } },
  { at: '.home-row', flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'center',
    minHeight: Math.max(SHORT() ? 40 : 56, TOUCH() ? finger(42) : 0), padding: [4, 12], gap: 12, border: 1 }),
    look: { fill: ['#241f19', '#151412'], border: alpha(FRAME, 0.42) },
    hover: { look: { fill: ['#48341d', '#2b2017'], border: HIGHLIGHT } },
    enters: { time: 0.18, opacity: 0.3, shift: [0, 4] } },
  { at: '.home-row.mine', look: { fill: ['#3d301c', '#261e15'], border: FRAME } },
  { at: '.home-row:disabled', look: { opacity: 0.48 } },
  { at: '.home-key', box: { width: 29, height: 29, justify: 'center', border: 1, shrink: 0 },
    look: { border: FRAME, radius: 3, fill: '#120f0b' }, text: { size: 18, face: 'display', color: HIGHLIGHT, align: 'center' } },
  { at: '.home-name', box: { grow: 1, basis: 0, minWidth: 0, overflow: 'hidden' },
    text: { size: 19, weight: 600, align: 'start', color: INK, whole: true } },
  { at: '.home-action', box: { shrink: 0 }, text: { size: 15, face: 'display', color: ACCENT, whole: true } },
  { at: '.invited .home-action', text: { color: '#ffa990' } },
  { at: '#home-help', text: { size: 15, line: 1.25, align: 'center', color: '#cec0a7' } },
  { at: '.home-close', box: () => ({ minHeight: TOUCH() ? finger(38) : 30, justify: 'center' }),
    text: { size: 16, color: INK, align: 'center' } },
];
