// The pause menu's What's new (#1053, `whatsNew.ts`) drawn by the engine: its tab's badge, a pill inside the tab
// after its words (from review: "Count badge will look better if its inside the button"; over the tab's corner it
// stood out past the tab's frame), the tabs as wide with it and without (each takes an equal share of the row); the
// page laid over the pages' cell (so its list never makes the box taller: the cell is as tall as the tallest of the
// other pages) with its list scrolling, by the wheel and a finger's drag alike, in two columns side by side where
// the window allows and stacked as one where it's narrow (from review: "Lets show whats new in 2 columns, if screen
// width allows"); each day's heading, and its lines. What the player saw on an earlier visit and what's new to them
// look apart (from the owner: "make style of whats new different depending on what the user saw vs actually new"):
// each heading carries the date and a seal. A fine thread joins the inset stones
// down its left side. New entries light both the stone and the line beside it.
import { SHORT, TOUCH, mediaQuery } from './controlsSheet';
import { cut, metal } from './bookArt';
import { HIGHLIGHT } from './kit/theme';
import type { Painted, Sheet } from './kit/sheet';
import type { Mark } from './kit/sheetRules';

/** the pause menu's narrow window (`pauseSheet.ts`'s `NARROW`, asked here too: that module spreads this sheet) */
const NARROW = mediaQuery('(max-width: 720px)');
/** the badge's red */
const BADGE = '#952d17';
// The quill is engraved into the seal. Keep it a constant size as the
// date and its translated month name wrap on a narrow display.
function dateBand(el: Element, w: number, h: number): Painted {
  const fresh = el.classList.contains('fresh');
  return { key: 'journal-day-' + fresh, shared: true, paint(c) {
    c.save();
    const wash = c.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0, fresh ? '#784017' : '#422818');
    wash.addColorStop(.46, fresh ? '#44220c' : '#291b11');
    wash.addColorStop(1, '#180e0600');
    c.fillStyle = wash;
    c.fill(cut(w, h, 1, 7));
    const edge = c.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, '#785029');
    edge.addColorStop(.26, fresh ? '#ffdf86' : '#cfa266');
    edge.addColorStop(1, 'transparent');
    c.fillStyle = edge;
    c.fillRect(8, 1, w - 9, .75);
    c.fillRect(8, h - 2, w - 9, 1);
    c.translate(18, h / 2);
    const face = c.createRadialGradient(-3, -5, 1, 0, 0, 13);
    face.addColorStop(0, fresh ? '#cb5821' : '#784423');
    face.addColorStop(.78, fresh ? '#641908' : '#23150c');
    face.addColorStop(1, '#100704');
    c.fillStyle = face;
    c.strokeStyle = '#d29c55';
    c.beginPath();
    c.arc(0, 0, 12, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = metal(c, 16, 17);
    c.fill(new Path2D('M-6 8L-3 3Q-4 -5 7 -8L6 -3L3 -1L6 -2Q4 3 -2 4L-5 8ZM-2 2L4 -5L-1 3Z'), 'evenodd');
    c.restore();
  } };
}

function thread(el: Element): Mark[] {
  const fresh = el.classList.contains('fresh');
  const end = !el.nextElementSibling?.classList.contains('wn-entry');
  return [
    { inset: [0, 'auto', end ? 'auto' : 0, 17],
      bar: { width: 1, height: end ? 15 : undefined, fill: fresh ? '#b07131' : '#55371e' } },
    { inset: [7, 'auto', 'auto', 10], bar: { width: 15, height: 15, fill: 'transparent' },
      picture: { key: 'journal-gem-' + fresh, shared: true, size: [15, 15], paint(c) {
        c.save();
        c.translate(7.5, 7.5);
        if (fresh) { c.shadowColor = '#ffa019'; c.shadowBlur = 5; }
        c.fillStyle = fresh ? '#ffad31' : '#301d0e';
        c.strokeStyle = fresh ? '#fff3ab' : '#ab7d45';
        c.fill(new Path2D('M0 -4L3 0L0 4L-3 0Z'));
        c.stroke(new Path2D('M0 -4L3 0L0 4L-3 0Z'));
        c.restore();
      } } },
  ];
}

export const WHATS_NEW_SHEET: Sheet = [
  // (five tabs: wider than four's row, and closer where it's narrow, so Performance keeps its whole word)
  { at: '.pb-tabs .tab', when: NARROW, box: { padding: [8, 3] }, text: { spacing: 0 } },
  { at: '.tab[data-pause-tab="news"]', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'center' } },
  { at: '.wn-badge', box: { margin: [0, 0, 0, 6], minWidth: 18, padding: [0, 4], border: 1, shrink: 0 },
    look: { fill: ['#ea5530', BADGE], border: '#f5b668', radius: 10 },
    text: { face: 'body', weight: 700, size: 11, line: 16 / 11, spacing: 0, color: '#fff', align: 'center' } },
  // the page over the cell, its list filling it and scrolling
  { at: '.pb-pages', box: { position: 'relative' } },
  { at: '.pb-page.pb-news', box: { position: 'absolute', inset: 0, margin: 0 } },
  { at: '.wn-list', flex: true, box: () => ({ direction: NARROW() ? 'column' : 'row',
    alignItems: NARROW() ? 'stretch' : 'start', gap: NARROW() ? 0 : 19, grow: 1, basis: 0, shrink: 1, minHeight: 0, overflow: 'hidden',
    padding: [0, 6, 4, 0] }) },
  // This list covers every page. While hidden it must not intercept wheel or touch scrolls.
  { at: '.pb-news:not(.off) .wn-list', scrolls: true },
  // (two columns side by side where the window allows, stacked as one where it's narrow)
  { at: '.wn-col', flex: true, box: () => ({ direction: 'column', grow: 1, basis: NARROW() ? 'auto' : 0, minWidth: 0,
    shrink: 0 }) },
  { at: '.wn-col:empty', box: { display: 'none' } },
  { at: '.wn-day', box: () => ({ margin: [SHORT() ? 9 : 15, 0, 0, 0], padding: [7, 7, 7, 40], minHeight: 35 }),
    paint: dateBand, text: { face: 'display', weight: 700, size: 15, line: 1.3, color: '#efca8a', spacing: .3 } },
  { at: '.wn-day.fresh', text: { color: '#ffe4a5' },
    after: { says: '    ◆ NEW', text: { face: 'body', weight: 700, size: 11, spacing: 1.1, color: HIGHLIGHT } } },
  { at: '.wn-day:first-child', box: { margin: 0 } },
  { at: '.wn-col + .wn-col .wn-day:first-child', when: NARROW, box: { margin: [12, 0, 0, 0] } },
  { at: '.wn-entry', box: () => ({ padding: [TOUCH() ? 6 : 5, 5, 5, 33] }),
    marks: thread, text: () => ({ size: SHORT() ? 13 : 14, line: 1.38, color: '#d8c9b2' }) },
  { at: '.wn-entry:nth-child(odd)', look: { fill: '#9d704410' } },
  { at: '.wn-entry.fresh', look: { fill: ['#41230d99', '#2d190a99'] }, text: { color: '#fff1d1', weight: 600 } },
];
