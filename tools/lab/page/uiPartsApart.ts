// `lab ui`'s pause menu pages: every part a player reads or presses on a page of settings (a row's name, a button,
// a choice, a note, a listed line) clear of every other, where the UI kit draws them. On a phone held sideways in
// touch mode (832x384@3.75) the Performance tab drew its recording note over Send last minute and the Profiler's name
// on its lower edge: the parts' own checks, each button within the box and the two buttons apart, all passed.
import { boxOf, seenOf } from './lab';

/** the parts of a page of settings that must lie clear of each other */
const PARTS = [
  '.opt-row > span', '.btn', '.seg', '.opt-inline', 'label.opt-row', '.opt-level',
  '.recording-note', '.profile-note', '.profile-parts li',
].join(', ');
/** how far two boxes may share an edge's rounding (css px) and still count as apart */
const TOUCHING_PX = 0.5;

/** Whether two boxes share more of the screen than their edges' rounding. */
function overlap(one: DOMRect, other: DOMRect): boolean {
  const across = Math.min(one.right, other.right) - Math.max(one.left, other.left);
  const down = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
  return across > TOUCHING_PX && down > TOUCHING_PX;
}

/** A part named for a report: its id, else its first class and the start of its words. */
function named(part: Element): string {
  if (part.id) return `#${part.id}`;
  const words = (part.textContent ?? '').trim().slice(0, 24);
  const kind = part.classList[0] ? `.${part.classList[0]}` : part.tagName.toLowerCase();
  return words ? `${kind} "${words}"` : kind;
}

/** Each pair of `page`'s parts that lie over each other (one inside the other aside), named for a report. */
export function partsOverlapping(page: Element): string[] {
  const parts = [...page.querySelectorAll(PARTS)].filter((part) => seenOf(part));
  const boxes = parts.map((part) => boxOf(part));
  const found: string[] = [];
  for (let first = 0; first < parts.length; first++) {
    for (let second = first + 1; second < parts.length; second++) {
      const nested = parts[first].contains(parts[second]) || parts[second].contains(parts[first]);
      if (nested || !overlap(boxes[first], boxes[second])) continue;
      found.push(`${named(parts[first])} over ${named(parts[second])}`);
    }
  }
  return found;
}
