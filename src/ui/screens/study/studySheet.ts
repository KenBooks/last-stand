// The library's study drawn by the engine (ui/kit's sheet; #973, and from the owner, #1251: "we should have no native
// UI, only engine based by now"), rule for rule from `_study.scss`: the scroll shelf's menu (its Study and Insights
// tabs over two panels laid in one place, so the window is the larger's size on either; each list's rows in fixed
// columns; the budget bars, the switches; a foe's card and an Insight's figure placed by their modules in window
// px), the tracker at the screen's top while a study runs (`trackPlace.ts` places it), "Insight learnt" against the
// screen's right edge (`learnt.ts` places and times it) and the leave prompt at its foot. Each is `study.ts`'s
// markup, written and listened to there as before. Sizes are px of the lobby's scale. Not drawn: the switch's knob
// sliding over as it's flipped, the bars' fill shaded across (one colour), a long name's ellipsis (cut at its box).
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { drawModal, windowShare } from '../../modalSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { safeInsets } from '../../kit/safeArea';
import { runsOnTheClock } from '../../kit/sheetDirty';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { uiScales } from '../../scale';
import { learntLeft, learntTop } from './learnt';
import { trackPlaced } from './trackPlace';

/** a narrow screen (`max-width: 560px`): a row's time and state under its name */
const NARROW = mediaQuery('(max-width: 560px)');
/** a very narrow one (`max-width: 480px`): the Insights tab's columns narrower */
const NARROWEST = mediaQuery('(max-width: 480px)');
/** the layers they're drawn in among the page's (`z-index` 40 to 42, under the modals') */
const TRACK_LAYER = 40;
const LEAVE_LAYER = 41;
const LEARNT_LAYER = 42;
const GOLD = '#ffe7b0';
const GREEN = '#8ae88e';
/** a card on a panel (`$panel-raised`) */
const RAISED = 'rgba(22,20,24,.95)';
/** the menu's box's padding across and its border (the modals' `.modal-box`, px) */
const BOX_PAD = 26;
const BOX_BORDER = 2;

/** A font size that reads on any screen (`readable($v, $least)`): `v`, but at least `least` css px once scaled. */
const readable = (v: number, least: number): number => Math.max(v, least / uiScales.ui);
/** SCSS's `ui($v)` inside the menu's box, which is zoomed by the UI's scale as well: `v` times the scale. */
const zoomedUi = (v: number): number => v * uiScales.ui;
/** css px as px of the lobby's scale. */
const fromCss = (css: number): number => css / uiScales.ui;

/** The menu's box's width (`min(760px, 94vw / --ui)`), and the room inside it for its panels. */
const boxWidth = (): number => Math.min(760, windowShare(0.94).w);
const panelWidth = (): number => boxWidth() - BOX_PAD * 2 - BOX_BORDER * 2;

/** A place the page writes as a transform (`translate(Xpx, Ypx)`), in px of the lobby's scale. */
function translated(element: Element): [number, number] {
  const found = /translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec((element as HTMLElement).style.transform);
  return found ? [fromCss(Number(found[1])), fromCss(Number(found[2]))] : [0, 0];
}

/** A bar's share filled, as its module writes it (`scaleX(share)`). */
function filled(element: Element): number {
  const found = /scaleX\(\s*([\d.]+)\s*\)/.exec((element as HTMLElement).style.transform);
  return found ? Math.max(0, Math.min(1, Number(found[1]))) : 0;
}

/** The menu's box, its title, its note and its tabs along the top. */
const BOX: Sheet = [
  { at: '.sd-box', box: () => ({ width: boxWidth(), maxHeight: windowShare(0.94).h, gap: 8 }),
    text: { align: 'start' } },
  // (the modals' title, `.sm-title` in `_modals.scss`)
  { at: '.sm-title', text: () => ({ face: 'display', size: 32, weight: 900, color: accent() }) },
  { at: '.sd-sub', text: () => ({ size: readable(15, 12), italic: true, color: INK, align: 'center' }) },
  { at: '.sd-note', text: () => ({ size: readable(13, 11), color: INK_DIM, align: 'center' }) },
  { at: '.sd-sub', when: SHORT, box: { display: 'none' } },
  { at: '.sd-note', when: SHORT, box: { display: 'none' } },
  { at: '.sd-tabs', flex: true, box: { direction: 'row', justify: 'center', gap: 6, border: [0, 0, 1, 0], shrink: 0 },
    look: { border: alpha(FRAME, 0.45) } },
  {
    at: '.sd-tab',
    flex: true,
    box: () => ({ direction: 'row', alignItems: 'center', justify: 'center', gap: 8, minWidth: 150,
      minHeight: TOUCH() ? 44 : undefined, padding: [6, 16], margin: [0, 0, -1, 0], border: 1 }),
    look: { fill: 'rgba(255,255,255,.03)', border: alpha(FRAME, 0.35), radius: [4, 4, 0, 0] },
    text: () => ({ face: 'display', weight: 700, size: readable(16, 13), spacing: 0.64, color: INK_DIM,
      whole: true }),
    hover: { look: { border: '#e2c07e' }, text: { color: GOLD } },
  },
  // (the tab shown: raised, its foot open onto the panel, `border-bottom-color` the fill's)
  { at: '.sd-tab[aria-selected="true"]', box: () => ({ border: [1, 1, 0, 1], padding: [6, 16, 7, 16] }),
    look: { fill: RAISED, border: alpha(FRAME, 0.8) }, text: { color: GOLD } },
  { at: '.sd-tab .k', box: { minWidth: 18, padding: [0, 4], border: 1 }, look: { border: FRAME, radius: 2 },
    text: () => ({ size: readable(11, 10), color: accent(), align: 'center', whole: true }) },
  { at: '.sd-tab .k', when: TOUCH, box: { display: 'none' } },
  // (the two panels laid in one place, the second drawn back over the first: the window the larger's size on either
  // tab, nothing moving as they're switched; the one not shown faded out and taking no pointer)
  { at: '.sd-panels', flex: true, box: { direction: 'row', alignItems: 'stretch', minHeight: 0, shrink: 1 } },
  { at: '.sd-panel', flex: true, box: () => ({ direction: 'column', gap: 8, width: panelWidth(), shrink: 0,
    minHeight: 0 }) },
  { at: '.sd-panel + .sd-panel', box: () => ({ direction: 'column', gap: 8, width: panelWidth(), shrink: 0,
    minHeight: 0, margin: [0, 0, 0, -panelWidth()] }) },
  { at: '.sd-panel.off', shut: true, look: { opacity: 0 } },
  // (the planted fault's: the panel not shown taken out of the layout)
  { at: '.sd-panel[style*="display: none"]', box: { display: 'none' } },
  { at: '.sd-row', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center', gap: 16, shrink: 0 } },
  { at: '.sd-go', box: { minWidth: 220 } },
];

/** The Study tab: its heads and its list of foes, each row the same columns. */
const STUDY_LIST: Sheet = [
  { at: '.sd-cols', flex: true, box: { direction: 'row', alignItems: 'center', gap: [8, 0], padding: [0, 17, 0, 13],
    shrink: 0 },
  text: () => ({ size: readable(11, 10), upper: true, spacing: 0.66, color: INK_DIM, whole: true }) },
  { at: '.sd-cols', when: NARROW, box: { display: 'none' } },
  { at: '.sd-cols span:nth-child(1)', box: { grow: 2.2, basis: 0, minWidth: 0 } },
  { at: '.sd-cols span:nth-child(2)', box: { grow: 1.2, basis: 0, minWidth: 0 } },
  { at: '.sd-cols span:nth-child(3)', box: { grow: 1.4, basis: 0, minWidth: 0 } },
  { at: '.sd-cols span:nth-child(4)', box: { grow: 1.3, basis: 0, minWidth: 0 }, text: { align: 'end' } },
  { at: '.sd-list', flex: true, scrolls: 'bar', box: () => ({ direction: 'column', gap: 4, overflow: 'scroll',
    padding: [0, 4, 0, 0], shrink: 1, minHeight: 0,
    maxHeight: SHORT() ? innerHeight * 0.48 : fromCss(innerHeight * 0.52) }) },
  {
    at: '.sd-foe',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', alignItems: 'center', gap: [8, 2], wrap: NARROW(), minHeight: 44,
      padding: [5, 12], border: 1, shrink: 0 }),
    look: { fill: 'rgba(255,255,255,.05)', border: alpha(FRAME, 0.35), radius: 3 },
    text: { color: INK, align: 'start' },
    hover: { look: { fill: 'rgba(255,231,176,.08)' } },
  },
  { at: '.sd-foe.picked', look: { fill: 'rgba(255,210,122,.12)', border: '#ffd27a' }, ring: '#ffd27a' },
  { at: '.sd-foe.locked', look: { opacity: 0.62 } },
  // (each column a share of the row, as `$sd-cols`; on a short screen the name's and the state's shares smaller)
  { at: '.sd-name', box: () => ({ grow: SHORT() ? 2 : 2.2, basis: 0, minWidth: 0, overflow: 'hidden' }),
    text: () => ({ face: 'display', weight: 700, size: readable(17, 14), color: GOLD, whole: true }) },
  { at: '.sd-bonus', box: () => ({ grow: SHORT() ? 1 : 1.2, basis: 0, minWidth: 0 }),
    text: () => ({ weight: 700, size: readable(15, 12.5), color: GREEN, whole: true }) },
  { at: '.sd-time', box: { grow: 1.4, basis: 0, minWidth: 0, overflow: 'hidden' },
    text: () => ({ size: readable(15, 12.5), color: INK, whole: true }) },
  { at: '.sd-state', flex: true, box: () => ({ direction: 'row', justify: 'end', alignItems: 'center',
    grow: SHORT() ? 1 : 1.3, basis: 0, minWidth: 0, overflow: 'hidden' }),
  text: () => ({ size: readable(15, 12.5), color: '#e0c898', whole: true }) },
  // (an upright narrow screen: the name and bonus on the first line, the time and state under them)
  { at: '.sd-name', when: NARROW, box: { grow: 1, basis: '60%', minWidth: 0, overflow: 'hidden' } },
  { at: '.sd-bonus', when: NARROW, box: { grow: 0, shrink: 0 } },
  { at: '.sd-time', when: NARROW, box: { grow: 1, basis: '60%', minWidth: 0, overflow: 'hidden' } },
  { at: '.sd-state', when: NARROW, box: { direction: 'row', justify: 'end', alignItems: 'center', grow: 1,
    basis: 0, minWidth: 0 } },
  // (the line over Study, one line's room kept whether it says anything or not)
  { at: '.sd-said', box: () => ({ height: readable(15, 12) * 1.4, overflow: 'hidden', shrink: 0 }),
    text: () => ({ size: readable(15, 12), line: 1.4, color: '#ffb27a', align: 'center', whole: true }) },
];

/** The Insights tab: its count and ask, its heads and rows, each a switch. */
const INSIGHTS_LIST: Sheet = [
  { at: '.in-sub', text: () => ({ size: readable(14, 12), italic: true, color: INK, align: 'center' }) },
  { at: '.in-sub', when: SHORT, box: { display: 'none' } },
  { at: '.in-head', flex: true, box: () => ({ direction: 'row', justify: 'between', alignItems: 'center', gap: 10,
    minHeight: readable(14, 12) * 2.6, shrink: 0 }) },
  { at: '.in-count', box: { shrink: 0 }, text: () => ({ face: 'display', weight: 700, size: readable(16, 13),
    color: GOLD, whole: true }) },
  { at: '.in-ask', box: { grow: 1, minWidth: 0 }, text: () => ({ size: readable(14, 12), color: '#ffd166',
    align: 'end' }) },
  { at: '.in-cols', flex: true, box: { direction: 'row', alignItems: 'center', gap: [10, 0], padding: [0, 10],
    shrink: 0 },
  text: () => ({ size: readable(11, 10), upper: true, spacing: 0.66, color: INK_DIM, whole: true }) },
  { at: '.in-cols span:nth-child(n + 2)', text: { align: 'center' } },
  { at: '.in-list', flex: true, scrolls: 'bar', box: () => ({ direction: 'column', gap: 4, overflow: 'scroll',
    padding: [0, 4, 0, 0], shrink: 1, minHeight: 0,
    maxHeight: SHORT() ? innerHeight * 0.46 : fromCss(innerHeight * 0.5) }) },
  { at: '.in-foe', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: [10, 0],
    minHeight: TOUCH() ? 48 : 40, padding: [4, 10], border: 1, shrink: 0 }),
  look: { fill: 'rgba(255,255,255,.03)', border: alpha(FRAME, 0.35), radius: 3 }, text: { color: INK } },
  { at: '.in-foe.on', look: { fill: 'rgba(122,216,126,.06)', border: 'rgba(122,216,126,.55)' } },
  { at: '.in-foe.out', look: { opacity: 0.55 } },
  // (the columns, `$in-cols`: the name takes what's left)
  { at: ':is(.in-cols, .in-foe) > :nth-child(1)', box: { grow: 1, basis: 0, minWidth: 0, overflow: 'hidden' } },
  { at: ':is(.in-cols, .in-foe) > :nth-child(2)', box: () => ({ width: zoomedUi(NARROWEST() ? 54 : 70),
    shrink: 0 }) },
  { at: ':is(.in-cols, .in-foe) > :nth-child(3)', box: () => ({ width: NARROWEST() ? zoomedUi(64)
    : readable(zoomedUi(96), 72), shrink: 0 }) },
  { at: ':is(.in-cols, .in-foe) > :nth-child(4)', box: () => ({ width: zoomedUi(NARROWEST() ? 100 : 112),
    shrink: 0 }) },
  { at: '.in-name', text: () => ({ face: 'display', weight: 700, size: readable(16, 13.5), color: GOLD,
    whole: true }) },
  { at: '.in-bonus', text: () => ({ weight: 700, size: readable(15, 12.5), color: GREEN, align: 'center',
    whole: true }) },
  { at: '.in-left', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center' },
    text: () => ({ size: readable(15, 12.5), color: INK, whole: true }) },
  { at: '.in-switch', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center' },
    text: { size: 12, color: INK_DIM, whole: true } },
  { at: '.in-none', box: { margin: [10, 0] }, text: { size: 14, color: INK_DIM, align: 'center' } },
  { at: '.in-row', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center', gap: 16 } },
];

/** The switch's height (a finger's on touch) and its knob's side and inset (`$knob`, `$knob-in`, px). */
const switchHigh = (): number => (TOUCH() ? Math.max(40, zoomedUi(28)) : zoomedUi(28));
const KNOB = { side: 20, inset: 3, across: 84 };

/** An Insight's switch (off: its knob at the left, its word at the right; on, the other way round) and its bar. */
const SWITCH_AND_BAR: Sheet = [
  {
    at: '.in-toggle',
    flex: true,
    box: () => ({ position: 'relative', width: zoomedUi(KNOB.across), height: switchHigh(), padding: 0,
      border: 1 }),
    look: () => ({ fill: '#2a2620', border: alpha(FRAME, 0.55), radius: zoomedUi(14) }),
    text: { face: 'display', weight: 700, size: 13, color: INK_DIM, whole: true },
    hover: { look: { border: '#e2c07e' } },
  },
  { at: '.in-toggle[aria-checked="true"]', look: { fill: '#2f7a33', border: '#46a84a' }, text: { color: '#eaffea' } },
  { at: '.in-toggle.swap', look: { border: '#ffd27a' }, text: { color: '#ffd27a' } },
  { at: '.in-toggle:disabled', look: { opacity: 0.35 } },
  { at: '.in-knob', box: () => ({ position: 'absolute', width: zoomedUi(KNOB.side), height: zoomedUi(KNOB.side),
    inset: [(switchHigh() - 2 - zoomedUi(KNOB.side)) / 2, 'auto', 'auto', zoomedUi(KNOB.inset)] }),
  look: { fill: '#8a7a62', radius: 999, shadow: { blur: 3, y: 1, color: 'rgba(0,0,0,.6)' } } },
  { at: '.in-toggle[aria-checked="true"] .in-knob', box: () => ({ position: 'absolute',
    width: zoomedUi(KNOB.side), height: zoomedUi(KNOB.side),
    inset: [(switchHigh() - 2 - zoomedUi(KNOB.side)) / 2, 'auto', 'auto',
      zoomedUi(KNOB.across) - 2 - zoomedUi(KNOB.side) - zoomedUi(KNOB.inset)] }),
  look: { fill: '#e8ffe8', radius: 999, shadow: { blur: 3, y: 1, color: 'rgba(0,0,0,.6)' } } },
  { at: '.in-word', flex: true, box: () => ({ position: 'absolute', direction: 'row', alignItems: 'center',
    inset: [0, zoomedUi(10), 0, 'auto'] }) },
  { at: '.in-toggle[aria-checked="true"] .in-word', flex: true, box: () => ({ position: 'absolute',
    direction: 'row', alignItems: 'center', inset: [0, 'auto', 0, zoomedUi(10)] }) },
  // (the bar: one size whatever it holds, its share filled from the left, its figure on a card over it)
  {
    at: '.ib-bar',
    hits: true,
    box: () => ({ position: 'relative', width: readable(zoomedUi(96), 72), maxWidth: '100%', shrink: 0,
      height: TOUCH() ? readable(zoomedUi(12), 12) : readable(zoomedUi(10), 10), border: 1, overflow: 'hidden' }),
    look: { fill: 'rgba(0,0,0,.45)', border: alpha(FRAME, 0.7), radius: 999 },
  },
  { at: '.ib-fill', box: (element) => ({ position: 'absolute', inset: [0, 'auto', 0, 0],
    width: `${filled(element) * 100}%` }), look: { fill: '#6cc170', radius: 999 } },
  { at: '.ib-bar.low .ib-fill', look: { fill: '#d48a54', radius: 999 } },
];

/** A foe's card beside the list, and an Insight's figure over its bar: each placed by its module in window px. */
const CARD_AND_TIP: Sheet = [
  {
    at: '#study-card',
    flex: true,
    lift: true,
    box: (element) => {
      const [x, y] = translated(element);
      return { position: 'absolute', inset: [y, 'auto', 'auto', x], direction: 'row', gap: 10,
        width: Math.min(330, fromCss(innerWidth - 20)), height: 168, padding: 10, border: 1, overflow: 'hidden' };
    },
    look: { fill: RAISED, border: alpha(FRAME, 0.7), radius: 4, shadow: { blur: 18, y: 6, color: 'rgba(0,0,0,.7)' } },
    text: { color: INK, align: 'start' },
  },
  { at: '#study-card.hidden', box: { display: 'none' } },
  { at: '.sc-pic', box: { width: 96, height: 96, border: 1, shrink: 0 },
    look: { fill: 'rgba(0,0,0,.35)', border: alpha(FRAME, 0.5), radius: 3 }, paint: cardPicture },
  { at: '.sc-pic > *', box: { display: 'none' } },
  { at: '.sc-text', flex: true, box: { direction: 'column', gap: 3, grow: 1, basis: 0, minWidth: 0 } },
  { at: '.sc-name', box: { overflow: 'hidden' }, text: () => ({ face: 'display', weight: 700,
    size: Math.max(16, fromCss(13)), color: GOLD, whole: true }) },
  { at: '.sc-where', text: () => ({ size: Math.max(12, fromCss(11)), italic: true, color: INK_DIM }) },
  { at: '.sc-facts', flex: true, box: { direction: 'column', margin: [2, 0, 0, 0], padding: [0, 0, 0, 14] },
    text: () => ({ size: Math.max(12.5, fromCss(11)), line: 1.25 }) },
  { at: '.sc-facts li', box: () => ({ maxHeight: Math.max(12.5, fromCss(11)) * 1.25 * 2, overflow: 'hidden' }),
    before: { says: '• ' } },
  { at: '.sc-terms', box: { margin: ['auto', 0, 0, 0] }, text: () => ({ weight: 700,
    size: Math.max(12.5, fromCss(11)), color: GREEN }) },
  {
    at: '#study-tip',
    lift: true,
    box: (element) => {
      const [x, y] = translated(element);
      return { position: 'absolute', inset: [y, 'auto', 'auto', x], border: 1,
        padding: [Math.max(5, fromCss(5)), Math.max(10, fromCss(8))] };
    },
    look: { fill: 'rgba(8,7,8,.97)', border: alpha(FRAME, 0.8), radius: 3,
      shadow: { blur: 18, y: 6, color: 'rgba(0,0,0,.8)' } },
    text: () => ({ size: Math.max(13, fromCss(12)), color: INK, whole: true }),
  },
  { at: '#study-tip.hidden', box: { display: 'none' } },
  { at: '#study-tip.bare', look: { fill: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', shadow: undefined } },
];

/** A foe's picture in its card (`foeCard.ts` draws it into the card's canvas), the box's own fill while it waits. */
function cardPicture(element: Element, w: number, h: number): ReturnType<NonNullable<Sheet[number]['paint']>> {
  return pictureOf(element, w, h, 'study card');
}

/** A picture made on the page's canvas inside `element`, drawn over its box once made (`.waiting` till then). */
function pictureOf(element: Element, w: number, h: number, key: string): ReturnType<NonNullable<Sheet[number]['paint']>> {
  const canvas = element.querySelector<HTMLCanvasElement>('canvas');
  if (!canvas?.width || element.classList.contains('waiting')) return null;
  // (the card's foe told apart by its name beside it: a new foe's picture is painted again)
  const said = element.parentElement?.textContent?.slice(0, 40) ?? '';
  return { key: `${key} ${w}x${h} ${said}`, paint: (c) => c.drawImage(canvas, 0, 0, w, h) };
}

/** The tracker at the screen's top: the foe and the book on one line, Stop, the fact under them in two lines' room. */
const TRACK: Sheet = [
  {
    at: '#study-track',
    hits: true,
    box: () => {
      const placed = trackPlaced();
      const wide = placed ? fromCss(placed.width) : Math.min(560, fromCss(innerWidth * 0.92));
      const left = placed ? fromCss(placed.left) : (fromCss(innerWidth) - wide) / 2;
      const top = placed ? fromCss(placed.top) : fromCss(safeInsets().top) + 10;
      return { position: 'absolute', inset: [top, 'auto', 'auto', left], width: wide, padding: [6, 12], border: 1 };
    },
    look: { fill: 'rgba(18,12,8,.82)', border: alpha(FRAME, 0.6), radius: 4 },
    text: { color: GOLD, align: 'start' },
  },
  { at: '#study-track.hidden', box: { display: 'none' } },
  { at: '.st-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10 } },
  { at: '.st-title', box: { grow: 1, basis: 0, minWidth: 0, overflow: 'hidden' },
    text: { face: 'display', weight: 700, size: 15, whole: true } },
  { at: '.st-book', box: { shrink: 0 }, text: { size: 13, color: INK_DIM, whole: true } },
  { at: '.st-stop', flex: true, box: () => ({ direction: 'row', alignItems: 'center', justify: 'center', shrink: 0,
    height: TOUCH() ? Math.max(fromCss(36), 24) : 24, padding: [0, 10], border: 1 }),
  look: { fill: 'rgba(40,28,16,.9)', border: alpha(FRAME, 0.7), radius: 3 },
  text: { face: 'display', weight: 700, size: 12, color: GOLD, whole: true } },
  { at: '.st-fact', box: { margin: [4, 0, 0, 0], minHeight: 14 * 1.3 * 2 },
    text: { size: 14, line: 1.3, italic: true, color: INK } },
  { at: '#study-track:not(.reading) .st-fact', text: { size: 14, line: 1.3, italic: false, color: '#ffd166' } },
];

/** "Insight learnt" against the screen's right edge, slid down into its place and faded, its time along its foot. */
const LEARNT: Sheet = [
  { at: '#study-learnt', hits: true, ease: 0.6, look: { opacity: 1 },
    box: () => ({ position: 'absolute', inset: [fromCss(learntTop()), 0, 'auto', 'auto'] }) },
  { at: '#study-learnt.hidden', box: { display: 'none' } },
  { at: '#study-learnt.in', enters: { time: 0.35, opacity: 0, shift: [0, -30] } },
  { at: '#study-learnt.leaving', shut: true, look: { opacity: 0 } },
  {
    at: '.sl-box',
    flex: true,
    box: () => ({ position: 'relative', direction: 'row', alignItems: 'center', gap: Math.max(12, fromCss(8)),
      maxWidth: fromCss(innerWidth * 0.94), border: [1, 0, 1, 1], overflow: 'hidden',
      padding: [Math.max(10, fromCss(7)), Math.max(16, fromCss(10)), Math.max(12, fromCss(9)),
        Math.max(16, fromCss(10))] }),
    look: () => ({ fill: ['rgba(28,20,12,.97)', 'rgba(12,9,7,.97)'], border: accent(), radius: [4, 0, 0, 4],
      shadow: { blur: 24, y: 6, color: 'rgba(0,0,0,.65)' } }),
    text: { align: 'start' },
  },
  { at: '.sl-pic', box: () => ({ width: Math.max(72, fromCss(52)), height: Math.max(72, fromCss(52)), border: 1,
    shrink: 0 }),
  look: { fill: 'rgba(0,0,0,.35)', border: alpha(FRAME, 0.6), radius: 3 },
  paint: (element, w, h) => pictureOf(element, w, h, 'study learnt') },
  { at: '.sl-pic > *', box: { display: 'none' } },
  { at: '.sl-text', flex: true, box: () => ({ direction: 'column', gap: Math.max(2, fromCss(1)), minWidth: 0 }) },
  { at: '.sl-head', text: () => ({ face: 'display', weight: 700, size: Math.max(12, fromCss(11)), spacing: 1.5,
    upper: true, color: accent(), whole: true }) },
  { at: '.sl-foe', box: { overflow: 'hidden' }, text: () => ({ face: 'display', weight: 700,
    size: Math.max(20, fromCss(15)), color: GOLD, whole: true }) },
  { at: '.sl-terms', text: () => ({ size: Math.max(14, fromCss(12)), color: INK }) },
  { at: '.sl-state', text: () => ({ size: Math.max(13, fromCss(11)), color: '#8fd18a' }) },
  { at: '.sl-state.off', text: { color: INK_DIM } },
  { at: '.sl-time', box: { position: 'absolute', inset: [ 'auto', 0, 0, 0], height: 2 },
    look: { fill: 'rgba(255,255,255,.08)' } },
  { at: '.sl-time i', box: () => {
    runsOnTheClock();
    return { position: 'absolute', inset: [0, 'auto', 0, 0], width: `${learntLeft() * 100}%` };
  }, look: () => ({ fill: accent() }) },
];

/** The leave prompt at the screen's foot, where the drink's buttons stand. */
const LEAVE: Sheet = [
  {
    at: '#study-leave',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', alignItems: 'center', justify: 'center', gap: 8, width: 240,
      height: TOUCH() ? Math.max(fromCss(44), 40) : 40, border: 1,
      margin: [0, 0, fromCss(safeInsets().bottom) + 120, 0] }),
    look: { fill: 'rgba(18,12,8,.86)', border: alpha(FRAME, 0.7), radius: 3,
      shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 16, spacing: 0.5, color: GOLD, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(40,28,16,.9)', border: '#e2c07e' } },
  },
  { at: '#study-leave.hidden', box: { display: 'none' } },
  { at: '#study-leave .k', box: { minWidth: 20, padding: [0, 4], border: 1 }, look: { border: FRAME, radius: 2 },
    text: () => ({ size: 12, color: accent(), align: 'center', whole: true }) },
  { at: '#study-leave .k', when: TOUCH, box: { display: 'none' } },
];

/** The menu's rules, each list's and what's placed over them. */
const MENU: Sheet = [...BOX, ...STUDY_LIST, ...INSIGHTS_LIST, ...SWITCH_AND_BAR, ...CARD_AND_TIP];

const trees: SheetTree[] = [];

/** A room over the screen: what's in it placed against it, or centred across at its foot (`foot`). */
const room = (at: number, foot = false): Panel => new Panel(layer(at), { position: 'absolute', inset: 0,
  direction: 'column', alignItems: 'center', justify: foot ? 'end' : 'start' }, {}, 'ui');

/** The study's menu, tracker, "Insight learnt" and leave prompt drawn by the engine from now on, the page's own out
 *  of sight. */
export function drawStudy(): void {
  if (trees.length) return;
  const menu = drawModal('study', MENU);
  if (menu) trees.push(menu);
  const parts = [['study-track', TRACK, TRACK_LAYER, false], ['study-learnt', LEARNT, LEARNT_LAYER, false],
    ['study-leave', LEAVE, LEAVE_LAYER, true]] as const;
  for (const [id, sheet, at, foot] of parts) {
    const page = document.getElementById(id);
    if (!page) continue;
    page.classList.toggle('kit-mirror', true);
    trees.push(new SheetTree(page, sheet, 'ui', room(at, foot)));
  }
}

