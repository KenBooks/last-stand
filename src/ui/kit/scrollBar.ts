// A thin scroll bar at a scrolling panel's right edge while the pointer is over it, or a finger or its thumb drags
// it (from play: "scrollbars need to be visible, thin ones are fine, but need to know the scroll position of each
// section (top, bottom etc), only on hover of container, otherwise hide them"): a faint track the panel's height and
// a gold thumb, its length the share of what's inside that shows, its place how far down it's scrolled; the thumb
// dragged as a window's is and the track pressed beside it paging that way ("scrollbars should be draggable like in
// a normal window"), the wheel gliding ("it also should be smooth scrolling"). The engine runs all of it (Bulwark's
// `ui/scroll.rs`, its `lab scrollers`); this is its look alone.
import { scrollWith } from './scroll';
import type { BarLook } from '../../engine/ui';
import type { Panel } from './panel';

/** The bar's look (px of the reference layout): 4 wide, 2 from the right edge, 3 from the ends, its thumb at least 18
 *  long, caught 3 wider than drawn, a press on the track paging 0.9 of the panel, shown on hover, gliding 0.06 s. */
const LOOK: BarLook = {
  wide: 4,
  right: 2,
  ends: 3,
  least: 18,
  grab: 3,
  page: 0.9,
  shows: 'hover',
  glide: 0.06,
  takes: true,
  track: 'rgba(255,255,255,.07)',
  thumb: 'rgba(214,180,110,.7)',
  hot: 'rgba(240,206,130,.95)',
};

/** the lab's canary (`lab ui --states storesBars`): no bar asked for (the panel scrolls without one) */
export const SCROLL_BARS = { asked: true };

/** `panel`, which scrolls, drawn with a thin bar while the pointer's over it, its wheel gliding. */
export function scrollBar(panel: Panel): void {
  scrollWith(panel, SCROLL_BARS.asked ? LOOK : null);
}
