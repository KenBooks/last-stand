// A phone held upright: the game boots and the hall of heroes shows that way (from players: the game "is not loading
// in portrait on phone"; the turn notice, `#rotate`, covered the loading screen from the first paint), and the turn
// is asked for once a hero is chosen, before the village shows. The notice is CSS's (`styles/_responsive.scss`):
// shown on a phone held upright once `body.landscape-only` is on, from the moment the lobby is entered for good, but
// while the hall is open (`body.in-hall`), where `body.turn-asked` shows it as a hero is chosen. A phone turned
// upright in the village or a run is covered as before.

/** a phone held upright, as the notice's CSS reads it */
const UPRIGHT_PHONE = '(orientation: portrait) and (max-width: 600px)';
const upright = matchMedia(UPRIGHT_PHONE);

/** the choice waiting for the phone to turn, if one is */
let waiting: (() => void) | null = null;

export const uprightPhone = (): boolean => upright.matches;

/** From now on the game asks for the screen sideways: the lobby (or a run) is what's shown. */
export function landscapeOnly(): void {
  document.body.classList.add('landscape-only');
}

/** Whether a choice is held for the phone to turn. */
export const landscapeAsked = (): boolean => waiting !== null;

/**
 * `go` once the screen is sideways: at once if it is, else the notice shown (`turn-asked`) and `go` run as the
 * phone turns. The page's orientation is locked to landscape where the browser lets it (full screen, an installed
 * app), so the turn is the phone's alone and the game turns with it; the notice stays the way for any other.
 * Asked again while one waits, the later `go` replaces it.
 */
export function whenLandscape(go: () => void): void {
  if (!upright.matches) { go(); return; }
  document.body.classList.add('turn-asked');
  lockLandscape();
  const first = waiting === null;
  waiting = go;
  if (!first) return;
  upright.addEventListener('change', turned);
  // (the tap that chose him is the gesture the page goes full screen on, `autoFullScreen.ts`, which it may not be
  // yet as he's chosen: locked again once it is)
  document.addEventListener('fullscreenchange', lockLandscape);
}

/** The choice held dropped (the screen closed by something else: a host's run begun under it). */
export function dropLandscapeAsk(): void {
  if (!waiting) return;
  waiting = null;
  document.body.classList.remove('turn-asked');
  upright.removeEventListener('change', turned);
  document.removeEventListener('fullscreenchange', lockLandscape);
}

function turned(): void {
  if (upright.matches || !waiting) return;
  const go = waiting;
  dropLandscapeAsk();
  go();
}

/** The page locked to landscape where it may be: refused outside full screen on most browsers, and absent on
 *  iPhones, where the notice alone asks. */
function lockLandscape(): void {
  const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
  if (!orientation?.lock) return;
  orientation.lock('landscape').catch(() => { /* not in full screen or not allowed: the notice asks */ });
}
