// The minimap's zoom (from the owner: "it will keep its zoom level between locations, and persist in user
// settings... max zoom out should be map size, max zoom in should be some reasonable setting"): kept as how many
// metres the round shows across, the same in the village and in a fight, from `CLOSEST` to the whole place, `ACROSS`
// till the player chooses (from the owner, of the village at 24 m: "make this the default zoom level"), in the cookie
// `last-stand-minimap-zoom` (`whole` for the whole place). Zoomed in, the map follows
// the hero, kept from showing past the place's edge (`minimapGpu.ts`). The wheel over the minimap and its + and -
// buttons (`minimapZoomButtons.ts`) step it, gliding from one to the next (from the owner: "can we make zoom
// smooth ?"), at once under reduced motion; a house's rooms are always shown whole.
import { readCookie, writeCookie } from '../core/cookies';
import { along, easeOut, now, reducedMotion } from './kit/motion';

/** the closest the minimap zooms in: how many metres it shows across (a fight's arena is 64) */
export const CLOSEST = 16;
/** how many metres across it shows till the player zooms (the square's fountain and a cottage beside it) */
export const ACROSS = 24;
/** how much a step of the wheel or a button zooms in or out */
const STEP = 1.25;
const COOKIE = 'last-stand-minimap-zoom';
/** the cookie's word for the whole place */
const WHOLE = 'whole';
/** how long a step's glide takes (s): a wheel turned on meanwhile glides on from where it stands */
const GLIDE = 0.22;

/** what a harness holds (`lab ui --states minimapZoom,minimapZoomRun --canary`): `dead` has a step do nothing,
 *  `unfollowed` keeps the map's middle at the place's, `forgets` ignores the kept zoom, `square` clips the map to
 *  its round's box (its corners shown past the round, as the engine clipped it before Bulwark 2be7aa8), `still` has
 *  a step jump, no glide */
export const MINIMAP_ZOOM = { dead: false, unfollowed: false, forgets: false, square: false, still: false };

/** The view the minimap was last drawn at: px of its 200 a metre, the world's point at its middle, how much closer
 *  than the whole place, how many metres across the whole place is (0 where it can't zoom: a house's rooms), and how
 *  many times its map has been painted (a harness counts them as he walks zoomed in). */
export const MINIMAP_VIEW = { s: 200 / 64, x: 0, z: 0, zoom: 1, whole: 0, paints: 0 };

/** how many metres across the player chose, Infinity for the whole place */
let across = readAcross();

/** the glide as it stands: the metres across it set off from, when (s, the kit's clock), and the place's width it
 *  glides in (another place shows its zoom at once) */
const glide = { from: 0, at: -Infinity, whole: 0 };

/** The zoom kept in the cookie: its metres across, Infinity for the whole place, `ACROSS` where there's none or it's
 *  past reading. */
function readAcross(): number {
  const text = readCookie(COOKIE);
  if (text === WHOLE) return Infinity;
  const kept = Number(text);
  return text && Number.isFinite(kept) && kept >= CLOSEST ? kept : ACROSS;
}

/** The zoom kept, `metres` across (Infinity for the whole place). */
function keep(metres: number): void {
  across = Number.isFinite(metres) ? Math.max(CLOSEST, metres) : Infinity;
  writeCookie(COOKIE, Number.isFinite(across) ? across.toFixed(2) : WHOLE);
}

/** How many metres across the minimap shows of a place `whole` metres across. */
export function shownAcross(whole: number): number {
  if (MINIMAP_ZOOM.forgets) return whole;
  return Math.min(whole, Math.max(CLOSEST, across));
}

/** How much closer than the whole place the minimap shows a place `whole` metres across (1 for all of it). */
export const zoomFor = (whole: number): number => whole / shownAcross(whole);

/** How many metres across the minimap shows now of a place `whole` metres across: the zoom chosen, or on its way
 *  there from the last, eased in metres' ratio so each part of the glide zooms by as much. */
export function glidedAcross(whole: number): number {
  const to = shownAcross(whole);
  if (whole !== glide.whole) {
    glide.whole = whole;
    glide.at = -Infinity;
  }
  const share = along(glide.at, GLIDE);
  if (share >= 1 || reducedMotion() || MINIMAP_ZOOM.still) return to;
  return glide.from * (to / glide.from) ** easeOut(share);
}

/** Whether the minimap's zoom is gliding from one step to the next. */
export const zoomGliding = (): boolean =>
  along(glide.at, GLIDE) < 1 && !reducedMotion() && !MINIMAP_ZOOM.still;

/** Whether the minimap can zoom further in (`dir` 1) or out (-1) where it's drawn now. */
export function canZoom(dir: 1 | -1): boolean {
  const whole = MINIMAP_VIEW.whole;
  if (whole <= 0) return false;
  const shown = shownAcross(whole);
  return dir > 0 ? shown > CLOSEST + 0.01 : shown < whole - 0.01;
}

/** The minimap zoomed a step in (`dir` 1) or out (-1) where it's drawn now, and the choice kept: at the whole place
 *  it's kept as the whole, so every place shows whole. */
export function zoomStep(dir: 1 | -1): void {
  const whole = MINIMAP_VIEW.whole;
  if (whole <= 0 || MINIMAP_ZOOM.dead) return;
  glide.from = glidedAcross(whole);
  glide.whole = whole;
  // (none under reduced motion: the step before stood where it ended, and a glide begun then read back from inside it
  // were motion let run within its time, as `lab ui --states minimapZoom` lets it after a step)
  glide.at = reducedMotion() || MINIMAP_ZOOM.still ? -Infinity : now();
  const next = shownAcross(whole) / STEP ** dir;
  keep(next >= whole - 0.01 ? Infinity : next);
}

/** Sets the zoom kept, `metres` across (Infinity for the whole place): the harness's way in. */
export const setMinimapAcross = keep;
