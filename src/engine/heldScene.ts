// The scene's targets held while the window's size moves (#1236: "doing live browser resize drops fps to <20").
// Every size the engine made the scene's targets again (its frame of light, its depth, the share drawn at fewer
// pixels, the depth's pyramid, the bloom's levels: 37 textures, 9 M texels), and the GPU waited 30 to 40 ms a
// frame for it on the lent 4080 and 3060 laptops, where a still frame waits 4. While the size moves, the scene keeps
// the targets it has as long as they hold what's wanted, drawn at their size and laid onto the screen's exact pixels
// by the grade (as a Resolution under 100% is); grown past, they're made again with room to grow on, never smaller.
// The canvas, the labels, the outline and the panels follow the screen's pixels every frame. Once the size has
// stood, the scene is fitted to it exactly, one making of its targets. Drawing straight onto the screen (Very low at
// 100%) has no grade to lay it on: there the scene follows the screen every size, as before.
import { perfClock } from '../core/perfClock';
import { tunable } from '../core/tuning';

type Size = { width: number; height: number };

/** How the scene's size is held while the window's size moves: `on` 0 never (each size made, as before: the lab's
 *  canary), `standsMs` how long the screen's size stands before the scene is fitted to it, `headroom` how much
 *  larger than wanted targets grown past are made, `most` how many times the pixels wanted held ones may have
 *  (shrunk past that, the frame draws more than it shows and they're made again) */
export const HELD_SCENE = tunable('heldScene', { on: 1, standsMs: 250, headroom: 1.15, most: 2.25 });

/** the screen's size as last told, and when it last changed (`perfClock`, ms) */
const screenWas = { width: 0, height: 0, changedAt: -Infinity };

/** Notes the screen's size as a frame is fitted; whether it has stood `HELD_SCENE.standsMs`. */
function screenStood(screen: Size): boolean {
  const now = perfClock.now();
  if (screen.width !== screenWas.width || screen.height !== screenWas.height) {
    screenWas.width = screen.width;
    screenWas.height = screen.height;
    screenWas.changedAt = now;
  }
  return now - screenWas.changedAt >= HELD_SCENE.standsMs;
}

/** Whether targets of `held` hold a scene of `want`, and aren't so much larger that the frame draws far more than it
 *  shows. */
function holds(held: Size, want: Size): boolean {
  if (held.width < want.width || held.height < want.height) return false;
  return held.width * held.height <= want.width * want.height * HELD_SCENE.most;
}

/** `want` grown by the headroom, for targets made while the size moves. */
const roomier = (want: Size): Size => ({
  width: Math.ceil(want.width * HELD_SCENE.headroom),
  height: Math.ceil(want.height * HELD_SCENE.headroom),
});

/** The scene's size to draw at for a scene of `want` on a screen of `screen`, its targets now `held` (none: 0 by 0),
 *  `direct` whether it's drawn straight onto the screen. */
export function sceneHeld(want: Size, screen: Size, held: Size, direct: boolean): Size {
  const stood = screenStood(screen);
  if (stood || HELD_SCENE.on <= 0 || direct || held.width <= 0) return want;
  if (held.width === want.width && held.height === want.height) return want;
  return holds(held, want) ? held : roomier(want);
}
