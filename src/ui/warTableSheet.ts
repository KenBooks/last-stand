// War Table. Tabs and actions stay outside the scrolling field. Every challenge uses the same
// space for its illustration and rule, so a different selection never moves the list under the pointer.
import { accent } from './diagFrame';
import type { Sheet } from './kit/sheet';
import { SHORT, SHORT_OR_UPRIGHT, TOUCH } from './controlsSheet';
import { FRAME, HIGHLIGHT, INK, INK_DIM, WELL, alpha } from './kit/theme';
import { uiScales } from './scale';

const CREAM = '#f6e8cb';
const NOTE = '#d8b87f';
const MUTED = '#aba9a1';
const LINE = '#373834';
const CLEARED = '#8fceb3';
const FINGER = 40;

// Space in reference pixels, including a fixed footer and the village card's lower margin.
const tall = (): number => innerHeight / uiScales.ui;
const room = (): number => Math.max(112, tall() - (SHORT() ? 214 : 300));

export const WAR_TABLE_SHEET: Sheet = [
  { at: '.vc-body, .vc-field, .vc-actions', flex: true, box: { direction: 'column', gap: 12 } },
  { at: '#vcard[data-war="on"]', box: { width: 930, padding: [22, 28, 24, 28], gap: 18 },
    look: { fill: ['#171b20', '#0b0e12'], border: '#664e30' } },
  { at: '#vcard[data-war="on"][data-mode="challenge"]', box: { width: 1160 } },
  { at: '#vcard[data-war="on"] .vc-title', text: { size: 28, spacing: 3, color: CREAM } },
  { at: '#vcard[data-war="on"] .vc-close',
    box: { position: 'absolute', inset: [16, 20, 'auto', 'auto'], padding: [9, 14] },
    text: { size: 15, underline: false, color: INK } },
  { at: '#vcard[data-war="on"] .vc-sub', box: { display: 'none' } },
  { at: '#vcard[data-war="on"] .vc-page', box: { gap: 20 } },
  { at: '#vcard[data-war="on"] .vc-body', scrolls: true,
    box: () => ({ direction: 'row', wrap: true, gap: [24, 20], alignItems: 'start', overflow: 'scroll',
      minHeight: 0, maxHeight: room(), padding: [0, 5, 0, 0] }) },
  { at: '#vcard[data-mode="challenge"] .vc-body', box: () => ({ height: Math.min(421, room()) }) },
  { at: '#vcard[data-war="on"] :is(.vc-field, .war-host, .war-board)', box: { basis: 286, grow: 1, minWidth: 0, gap: 14 } },
  { at: '#vcard[data-mode="challenge"] .vc-field', box: { basis: 326, gap: 14 } },
  { at: '.war-host', flex: true, box: { direction: 'column' } },

  // Navigation shares one baseline and a single gold underline marks the active mode.
  { at: '#war-modes', flex: true, box: { direction: 'row' }, look: { fill: '#101318' } },
  { at: '.war-mode', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center', gap: 10,
    basis: 0, grow: 1, minWidth: 0, padding: [13, 6], border: [0, 0, 2, 0] }, look: { border: LINE } },
  { at: '.war-mode.on', look: { fill: ['#1a1919', '#3d3021'], border: '#edc27a' } },
  { at: '.war-mode:not(:disabled):not(.on)', hover: { look: { fill: '#23282b', border: NOTE } } },
  { at: '.war-mode:disabled:not(.on)', look: { opacity: 0.55 } },
  { at: '.wm-icon', flex: true, box: { width: 22, height: 22, shrink: 0 } },
  { at: '.wm-icon svg', picture: [22, 22] },
  { at: '.wm-text', flex: true, box: { direction: 'column', minWidth: 0 } },
  { at: '.wm-name', text: { face: 'display', size: 17, color: MUTED } },
  { at: '.war-mode.on .wm-name', text: { color: '#ffdda0' } },

  // The challenge index. Each row has a quiet divider and only the selected row carries a gilt edge.
  { at: '.war-pick', flex: true, box: { direction: 'column', gap: 10, basis: 390, grow: 1.25, minWidth: 0 } },
  { at: '.war-head', box: { padding: [0, 0, 9, 0], border: [0, 0, 1, 0] }, look: { border: LINE },
    text: { face: 'display', size: 14, spacing: 1.4, color: NOTE, align: 'start' } },
  { at: '.war-list-title', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'between' } },
  { at: '#war-progress', text: { face: 'body', size: 14, weight: 600, color: CREAM } },
  { at: '#war-chals', flex: true, box: { direction: 'row', wrap: true, gap: [10, 4] } },
  { at: '.war-chal', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, basis: '46%', grow: 1,
    minWidth: 0, height: 72, padding: [5, 7], border: [0, 0, 1, 3] },
    look: { border: '#292f33', fill: '#15191e' }, text: { align: 'start' } },
  { at: '.war-chal.on', look: { fill: ['#42331f', '#2c241c'], border: '#d7ad6b' } },
  { at: '.war-chal:not(:disabled):not(.on)', hover: { look: { fill: '#242a2e', border: '#686254' } } },
  { at: '.wc-icon', flex: true, box: { width: 25, height: 25, shrink: 0 } },
  { at: '.wc-icon svg', picture: [25, 25] },
  { at: '.wc-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 3, grow: 1, minWidth: 0 } },
  { at: '.wc-name', text: { size: 16, weight: 600, color: INK } },
  { at: '.war-chal.on .wc-name', text: { color: '#ffdb97' } },
  { at: '.wc-line', text: { size: 12.5, color: MUTED } },
  { at: '.wc-best', box: { display: 'none' } },
  { at: '.war-chal.done .wc-best', box: { display: 'flex' }, text: { size: 11, color: CLEARED },
    before: { says: '✓  ', text: { color: CLEARED } } },

  // A painted seal over the selected challenge and its one special rule.
  { at: '.war-feature', flex: true, box: { direction: 'column', gap: 6, padding: [4, 12, 8, 12], border: 1 },
    look: { fill: '#0e1319', border: '#3d403f' } },
  { at: '.wf-top, .wf-text', flex: true, box: { direction: 'column', alignItems: 'center', gap: 5 } },
  { at: '.wf-icon', flex: true, box: { alignItems: 'center', justify: 'center', height: 106 } },
  { at: '.wf-icon svg', picture: [280, 106] },
  { at: '.wf-name', text: { face: 'display', size: 23, line: 1.2, color: CREAM } },
  { at: '.wf-line', text: { size: 14, color: MUTED } },
  { at: '.wf-stats', flex: true, box: { direction: 'row', gap: 6, padding: [8, 0] } },
  { at: '.wf-stat', flex: true, box: { direction: 'column', alignItems: 'center', gap: 3, basis: 0, grow: 1, minWidth: 0 } },
  { at: '.ws-val', text: { face: 'display', size: 17, color: CREAM, align: 'center' } },
  { at: '.ws-label', text: { size: 11, color: INK_DIM, align: 'center' } },
  { at: '#vcard[data-mode="challenge"] :is(.wf-stats, .wf-line)', box: { display: 'none' } },
  { at: '#wf-rule', box: { height: 64, justify: 'center', padding: [0, 6] },
    text: { size: 14, line: 1.35, color: '#d1d5d4', align: 'center' } },
  { at: '.war-how, #war-lines', flex: true, box: { direction: 'column', gap: 8 } },
  { at: '.wh-line', text: { size: 13, line: 1.24, color: '#c8c7c0', align: 'start' },
    before: { says: '◆   ', text: { size: 9, color: NOTE } } },

  // Completed attempts alone get rows. Keep a long co-op roster inside the records area.
  { at: '#war-board', flex: true, box: { direction: 'column', gap: 12 } },
  { at: '#war-rows', flex: true, scrolls: true, box: { direction: 'column', height: 204, overflow: 'scroll' } },
  { at: '#war-rows.empty', box: { justify: 'center', alignItems: 'center', gap: 9, padding: [0, 12] } },
  { at: '.wb-wreath', flex: true, box: { width: 62, height: 56 } },
  { at: '.wb-wreath svg', picture: [62, 56] },
  { at: '.wb-empty', text: { face: 'display', size: 18, color: '#d3c8b3' } },
  { at: '.wb-hint', text: { size: 14, color: MUTED } },
  { at: '.wb-row', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, padding: [6, 4],
    shrink: 0, border: [0, 0, 1, 0] }, look: { border: LINE } },
  { at: '.wb-rank', box: { width: 22 }, text: { face: 'display', size: 16, color: INK_DIM } },
  { at: '.wb-row.first .wb-rank, .wb-row.first .wb-time', text: { color: NOTE } },
  { at: '.wb-entry', flex: true, box: { direction: 'column', grow: 1, minWidth: 0 } },
  { at: '.wb-who', text: { size: 14, color: INK, align: 'start' } },
  { at: '.wb-when', text: { size: 11, color: MUTED, align: 'start' } },
  { at: '.wb-time', box: { shrink: 0 }, text: { size: 17, weight: 600, color: CREAM } },
  // the foes' and their might's steppers, as the starting wave's
  { at: '.war-step button', box: { padding: [5, 10] }, text: { size: 18, line: 1 } },
  { at: '.war-step button:disabled', look: { opacity: 0.35 }, hover: { text: { color: INK_DIM } } },
  {
    at: '#war-foes .wv-val, #war-might .wv-val',
    box: { minWidth: 124, padding: [6, 8], border: [0, 0, 0, 1], justify: 'center', alignItems: 'center' },
    look: { fill: WELL, border: alpha(FRAME, 0.35) },
    text: { size: 15, color: CREAM, align: 'center' },
  },
  { at: '.war-step .wv-val small', text: () => ({ color: accent() }) },
  { at: '#war-boss button', box: { maxWidth: 150, overflow: 'hidden' }, text: { whole: true } },
  { at: '.war-noboss', text: { size: 14, italic: true, color: INK_DIM } },
  // the battleground's foes: a chip each, two to a row, its name over its part in a wave; lit while it comes
  { at: '#war-roster', flex: true, box: { direction: 'row', wrap: true, gap: 6 } },
  {
    at: '.war-kind',
    flex: true,
    box: { direction: 'column', alignItems: 'start', gap: 1, basis: '46%', grow: 1, minWidth: 0, padding: [5, 9],
      border: 1 },
    look: { fill: WELL, border: alpha(FRAME, 0.3), radius: 3, opacity: 0.55 },
    text: { align: 'start' },
  },
  {
    at: '.war-kind.on',
    look: { fill: ['rgba(240,200,138,.16)', 'rgba(40,30,18,.75)'], border: 'rgba(240,200,138,.75)', opacity: 1 },
  },
  { at: '.war-kind:not(:disabled)', hover: { look: { border: HIGHLIGHT, opacity: 1 }, text: { color: CREAM } } },
  { at: '.wk-name', text: { face: 'body', size: 14, color: INK, whole: true } },
  { at: '.war-kind.on .wk-name', text: { color: CREAM }, after: { says: ' ✓', text: { color: '#8fd08a' } } },
  { at: '.wk-role', text: { size: 10, spacing: 1.2, upper: true, color: INK_DIM } },
  // Keep the party status and action visible even when the middle scrolls.
  { at: '#vcard[data-war="on"] .vc-actions',
    box: { direction: 'row', alignItems: 'center', gap: 18, border: [1, 0, 0, 0], padding: [16, 0, 0, 0] },
    look: { border: LINE } },
  { at: '#war-sum', box: { basis: 0, grow: 1, minWidth: 0 }, text: { size: 15, color: MUTED, align: 'start' } },
  { at: '#vcard[data-war="on"] #btn-start',
    box: { width: '36%', alignSelf: 'center', padding: [13, 14] },
    look: { fill: ['#956231', '#57331a'], border: '#ebc47e', shadow: { blur: 8, color: '#000' } },
    text: { size: 18, spacing: 1, color: '#fff0ca' } },
  { at: '.war-kind, .war-chal, .war-step button, #war-champions button, #war-boss button, .war-mode',
    when: TOUCH, box: () => ({ minHeight: FINGER / uiScales.ui }) },
  { at: '#vcard[data-war="on"]', when: SHORT_OR_UPRIGHT, box: { padding: [12, 16], gap: 9 } },
  { at: '#vcard[data-war="on"] .vc-title', when: SHORT, text: { size: 22 } },
  { at: '#vcard[data-war="on"] .vc-close', when: SHORT, box: { inset: [4, 10, 'auto', 'auto'] } },
  { at: '#vcard[data-war="on"] .vc-page', when: SHORT, box: { gap: 12 } },
  { at: '.war-mode', when: SHORT, box: { padding: [8, 4] } },
  { at: '#vcard[data-war="on"] .vc-body', when: SHORT, box: { gap: [12, 18] } },
  { at: '#vcard[data-war="on"] :is(.vc-field, .war-host, .war-board)', when: SHORT, box: { gap: 8 } },
  { at: '.war-chal', when: SHORT, box: { height: 50 } },
  { at: '.wc-line', when: SHORT, box: { display: 'none' } },
  { at: '#war-rows', when: SHORT, box: { height: 118 } },
  { at: '.wf-icon', when: SHORT, box: { height: 57 } },
  { at: '.wf-icon svg', when: SHORT, picture: [150, 57] },
  { at: '.war-how, #war-lines', when: SHORT, box: { gap: 5 } },
  { at: '#vcard[data-war="on"] .vc-actions', when: SHORT, box: { padding: [9, 0, 0, 0] } },
  { at: '#vcard[data-war="on"] #btn-start', when: SHORT_OR_UPRIGHT, box: { padding: [10, 14] }, text: { size: 16 } },
];
