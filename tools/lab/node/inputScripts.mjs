// A script every lab page runs first (`PAGE_SCRIPTS` in browser.mjs), serialized into the page, so it can use
// nothing from this module: the input's events heard before any of the page's own listeners.

/**
 * The page's input events told to the lab before the game hears them (`window.__labHeardFirst`, read by
 * `inputHandled` in page/lab.ts): its listeners on the window as it captures, made before any page script runs. The
 * lab's own listener, made as a measure runs, came after the game's, and a game listener that takes a press as its
 * own alone (`stopImmediatePropagation`: a press the engine's scrollers take, `src/ui/kit/scroll.ts`) hid it,
 * every press on the bar failing with "the page never got its pointerdown". Made after `noCapture`, so a press
 * under the lab's pointer lock is heard as the locked element's copy of it, as before.
 */
export function heardFirst() {
  const TYPES = [
    'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'click',
    'auxclick', 'contextmenu', 'wheel', 'keydown', 'keyup', 'touchstart', 'touchmove', 'touchend', 'touchcancel',
  ];
  const listeners = new Set();
  window.__labHeardFirst = listeners;
  const tell = (event) => {
    for (const listener of [...listeners]) listener(event);
  };
  for (const type of TYPES) window.addEventListener(type, tell, { capture: true, passive: true });
}
