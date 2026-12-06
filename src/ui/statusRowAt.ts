// Where the status row (`#buffs`, ui/statusRow.ts) stands on a desktop: in the window's bottom left corner, two
// columns stacking up beside the bottom bar, where the bar leaves the corner room for them (from the owner: "lets
// try showing status effects in 2 columns in bottom left corner, there is space there"); over the health's side of
// the bar as it's drawn where it doesn't (ui/bottomBar.ts tells it each frame the bar shows on a desktop). It stood
// a fixed 470 px of the HUD left of the window's middle, which is over the health's bar only while the bar is its
// full width in the window's middle. In a narrow window the bar is its orbs alone, or its keys alone (`NARROW`,
// ui/barMeter.ts), and the row was left hanging 100 to 220 px to their left, over nothing, out of the window under
// 564 css px (from play: "status effects dont fit on the new skills bar"); and at any width a sixth icon's time left
// lay 3 px into the keys' frame. Over the bar, the row ends where the keys begin while the health's side has room
// for it, starts at the bar's left edge where it hasn't (over the orb and the first keys, a little higher: they
// stand taller than a bar), and stands over the Frenzy's pips where it reaches under them. Written to the page
// (`--status-left`, `--status-foot` and the class `corner`, read by `styles/_hud.scss`; touch has its own place,
// `_touch.scss`) only as it changes: as the window does.

/** the row's most width over the bar: six icons of 34 px, 6 px between them (`#buffs`' `max-width`, less its last
 *  gap; px of the HUD, as every length here but `statusRowOver`'s `left`) */
export const ROW_WIDE = 6 * 34 + 5 * 6;
/** the row's foot over the window's, over the health's bar: the bar's upper rail stands 88 px up */
export const OVER_BAR = 114;
/** its foot over an orb or the keys, which stand 105 px up (`KEYS_STAND`, less on a bar drawn smaller): clear of
 *  them with an icon's time left under it (14 px) */
export const OVER_KEYS = 124;
const KEYS_STAND = 105;
/** how much higher it stands over the Frenzy's pips, which stand 6 px over the keys, 20 px tall */
export const OVER_FRENZY = 28;
/** the room kept between the row's end and the Frenzy's pips beside it */
const FRENZY_CLEAR = 8;
/** the corner's columns: their width (two icons and the gap between them); how far in from the window's left edge
 *  they stand at most (in the middle of a smaller room); the least room kept each side of them; their foot over the
 *  window's (the lowest icons' time left, 14 px, and 10 px clear under it); and the room the chat keeps beside them */
export const CORNER = { wide: 2 * 34 + 6, inset: 22, least: 10, foot: 24, beside: 8 };

/** The bar as the row is placed by it. */
export interface BarUnder {
  /** how far the bar's left edge stands from the window's: the corner's room */
  room: number;
  /** how far the health's side reaches left of the keys: its orb's room and its bar, its orb alone, or 0 */
  reach: number;
  /** how far from the keys' left edge the Frenzy's pips begin over them (Infinity: no pips shown) */
  frenzyAt: number;
  /** how much smaller than the HUD the bar is drawn (`barFit` in ui/barRoom.ts; 1 or none: as the HUD) */
  fit?: number;
}

/** Where the row stands: in the corner's two columns or over the bar, how far in from the window's left edge it
 *  starts, and its foot over the window's. */
export interface StatusPlace { corner: boolean; left: number; foot: number }

/** Where the row stands by a bar: in the corner beside it where the corner has the room, else over it. */
export function statusPlace(bar: BarUnder): StatusPlace {
  const spare = bar.room - CORNER.wide;
  if (spare >= CORNER.least * 2) return { corner: true, left: Math.min(CORNER.inset, spare / 2), foot: CORNER.foot };
  if (bar.reach >= ROW_WIDE) return { corner: false, left: bar.room + bar.reach - ROW_WIDE, foot: OVER_BAR };
  const overKeys = ROW_WIDE - bar.reach;
  const underFrenzy = overKeys > bar.frenzyAt - FRENZY_CLEAR;
  // (a bar drawn smaller stands less tall: the row keeps its clearance over it, not its height over the window's foot)
  const fit = bar.fit ?? 1;
  const foot = KEYS_STAND * fit + (OVER_KEYS - KEYS_STAND) + (underFrenzy ? OVER_FRENZY * fit : 0);
  return { corner: false, left: bar.room, foot: Math.round(foot) };
}

/** what the page was last told */
let written = '';
/** how far from the window's left edge the corner's columns end (css px), 0 with the row over the bar */
let cornerEnds = 0;
/** whether a fight is on: the row shows its effects only in one (`statusRow.ts`) */
let fighting = false;

/** The status row placed by the bar `bar`, whose row's left edge is drawn `left` css px into the window, the HUD
 *  drawn at `scale` (the corner's room is read off `left`). */
export function statusRowOver(left: number, scale: number, bar: Omit<BarUnder, 'room'>): void {
  const place = statusPlace({ ...bar, room: left / scale });
  const at = Math.round(place.left * scale * 2) / 2;
  cornerEnds = place.corner ? at + CORNER.wide * scale : 0;
  const key = `${at} ${place.foot} ${place.corner}`;
  if (key === written) return;
  written = key;
  const row = document.getElementById('buffs');
  row?.style.setProperty('--status-left', `${at}px`);
  row?.style.setProperty('--status-foot', `${place.foot}px`);
  row?.classList.toggle('corner', place.corner);
}

/** Whether a fight is on, told each frame by the row (`updateStatusRow`). */
export function statusRowFights(on: boolean): void {
  fighting = on;
}

/** How far from the window's left edge (css px, the HUD drawn at `scale`) the corner is the row's in a fight, the
 *  room kept beside it in: where the co-op chat's lines start then (`chatPanels.ts`), so no line lies under the
 *  columns as they stack up. 0 out of a fight and with the row over the bar. */
export function cornerKept(scale: number): number {
  return fighting && cornerEnds > 0 ? cornerEnds + CORNER.beside * scale : 0;
}
