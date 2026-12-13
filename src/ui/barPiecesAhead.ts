// The bottom bar's sculpted pieces asked for ahead of their need (`barPieceStore.ts` keeps them, a set a scale of
// the bar, the HUD's but in a row too narrow for it, `uiScales.bar`): each frame the store is told the pixels a px
// of its own the bar is drawn at, and those it would have
// with the window gone full screen, so that change paints with its own pieces in its first frame.
import { G } from '../state';
import { barDrawnAt } from './barSculptArt';
import { barArtScale, scalesFor, uiScales } from './scale';

/** The screen's size as the lab says it (css px), where the browser's own is read otherwise: under the lab's
 *  emulation the screen is the window, so no window there has a larger full screen to make pieces ahead for. */
export const BAR_SCREEN: { said: { width: number; height: number } | null } = { said: null };
/** whether the page is full screen, the browser's own (F11) or the page's */
const FULL_MODE = matchMedia('(display-mode: fullscreen)');
/** the pixels a px of the HUD the bar had the last time the page was full screen (0: not yet this visit) */
let fullSeenAt = 0;

/** The pieces' store told the pixels a px of the HUD the bar is drawn at, each frame, the bar shown or not, and
 *  those it would have with the window gone full screen: a desktop's pieces are asked for at both ahead of its
 *  paints. Asked for by the bar's paints alone, a bar hidden through a change of the window's size (a menu over it)
 *  was shown again with the old size's pieces stretched, the new ones a second behind; and with no set made for
 *  the full screen, every change to it and back drew the other size's pieces stretched for half a second (from
 *  play: "full screen toggle definitely needs to be more smooth"). The full screen's scale is foreseen from the
 *  screen's size until the page has been full screen, and is the one it had there after: the browser's zoom isn't
 *  known, so at another zoom than 100% the set foreseen is the wrong one, and the right one is made as the window
 *  first gets there. */
export function piecesAhead(touch: boolean): void {
  const pixels = G.renderer?.getPixelRatio() ?? 0;
  const whole = BAR_SCREEN.said ?? screen;
  const foreseen = pixels * scalesFor(whole.width, whole.height).hud;
  const drawnAt = pixels * ((touch ? uiScales.touch : barArtScale()) || 1);
  if (!touch && (document.fullscreenElement || FULL_MODE.matches)) fullSeenAt = drawnAt;
  barDrawnAt(drawnAt, touch ? 0 : fullSeenAt || foreseen, !touch);
}
