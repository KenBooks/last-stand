// Where the status row (`#buffs`, ui/statusRow.ts) stands over the bottom bar: over the health's side as the bar
// draws it now (ui/bottomBar.ts tells it each frame the bar shows on a desktop). It stood a fixed 470 px of the HUD
// left of the window's middle, which is over the health's bar only while the bar is its full width in the window's
// middle. In a narrow window the bar is its orbs alone, or its keys alone (`NARROW`, ui/barMeter.ts), and the row
// was left hanging 100 to 220 px to their left, over nothing, out of the window under 564 css px (from play: "status
// effects dont fit on the new skills bar"); and at any width a sixth icon's time left lay 3 px into the keys' frame.
// So the row ends where the keys begin while the health's side has room for it, starts at the bar's left edge where
// it hasn't (over the orb and the first keys, a little higher: they stand taller than a bar), and stands over the
// Frenzy's pips where it reaches under them. Written to the page (`--status-left`, `--status-foot`, read by
// `styles/_hud.scss`; touch has its own place, `_touch.scss`) only as it changes: as the window does.

/** the row's most width: six icons of 34 px, 6 px between them (`#buffs`' `max-width`, less its last gap; px of the
 *  HUD, as every length here but `statusRowOver`'s `left`) */
export const ROW_WIDE = 6 * 34 + 5 * 6;
/** the row's foot over the window's, over the health's bar: the bar's upper rail stands 88 px up */
export const OVER_BAR = 114;
/** its foot over an orb or the keys, which stand 105 px up: clear of them with an icon's time left under it (14 px) */
export const OVER_KEYS = 124;
/** how much higher it stands over the Frenzy's pips, which stand 6 px over the keys, 20 px tall */
export const OVER_FRENZY = 28;
/** the room kept between the row's end and the Frenzy's pips beside it */
const FRENZY_CLEAR = 8;

/** The bar as the row is placed over it. */
export interface BarUnder {
  /** how far the health's side reaches left of the keys: its orb's room and its bar, its orb alone, or 0 */
  reach: number;
  /** how far from the keys' left edge the Frenzy's pips begin over them (Infinity: no pips shown) */
  frenzyAt: number;
}

/** Where the row stands over a bar: how far in from the bar's left edge it starts, and its foot over the window's. */
export function statusPlace(bar: BarUnder): { inset: number; foot: number } {
  if (bar.reach >= ROW_WIDE) return { inset: bar.reach - ROW_WIDE, foot: OVER_BAR };
  const overKeys = ROW_WIDE - bar.reach;
  const underFrenzy = overKeys > bar.frenzyAt - FRENZY_CLEAR;
  return { inset: 0, foot: OVER_KEYS + (underFrenzy ? OVER_FRENZY : 0) };
}

/** what the page was last told */
let written = '';

/** The status row stood over the bar `bar`, whose row's left edge is drawn `left` css px into the window, the HUD
 *  drawn at `scale`. */
export function statusRowOver(left: number, scale: number, bar: BarUnder): void {
  const place = statusPlace(bar);
  const at = Math.round((left + place.inset * scale) * 2) / 2;
  const key = `${at} ${place.foot}`;
  if (key === written) return;
  written = key;
  const row = document.getElementById('buffs');
  row?.style.setProperty('--status-left', `${at}px`);
  row?.style.setProperty('--status-foot', `${place.foot}px`);
}
