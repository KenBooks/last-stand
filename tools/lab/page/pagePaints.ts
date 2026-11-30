// What the page still paints of a state of `lab ui` (#973: the UI moves onto the engine's kit, a panel at a time).
// An element the kit draws stays on the page out of sight (`.kit-mirror`) or laid out painting nothing
// (`.kit-ghost`); any other element shown that paints something of its own (words, a fill, a border, a shadow, a
// picture) is the page's still. Each is named once, the outermost of those that paint: what is left to port.
import { describe } from './uiKit';

/** the elements the engine draws in, never the page's UI */
const CANVASES = new Set(['rust-canvas', 'game']);
/** the most named on a line */
const LISTED = 12;

/** Whether a computed colour shows (not `transparent`, not of alpha 0). */
function shows(color: string): boolean {
  if (color === 'transparent') return false;
  const alpha = /rgba?\([^)]*,\s*([\d.]+)\)/.exec(color);
  return !alpha || Number(alpha[1]) > 0;
}

/** Whether `element` has words of its own: a text node in it with more than space. */
function hasWords(element: Element): boolean {
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) return true;
  }
  return false;
}

/** Whether a border of `style`'s shows. */
function hasBorder(style: CSSStyleDeclaration): boolean {
  const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
  return sides.some((side) => {
    const width = parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`));
    return width > 0 && shows(style.getPropertyValue(`border-${side.toLowerCase()}-color`));
  });
}

/** Whether `element` paints something of its own. */
function paints(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === 'svg' || tag === 'img' || tag === 'canvas' || tag === 'video') return true;
  if (hasWords(element)) return true;
  const style = getComputedStyle(element);
  if (shows(style.backgroundColor) || style.backgroundImage !== 'none') return true;
  return style.boxShadow !== 'none' || hasBorder(style);
}

/** Whether `element` is shown, with an area, on the page's own layer (not the engine's, not out of sight). */
function onThePage(element: Element): boolean {
  if (CANVASES.has(element.id)) return false;
  if (element.closest('.kit-mirror, .kit-ghost')) return false;
  const box = element.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return false;
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

/** The outermost elements of the body the page paints itself, in the page's order. */
export function paintedByPage(): Element[] {
  const found: Element[] = [];
  for (const element of document.querySelectorAll('body *')) {
    if (found.some((outer) => outer.contains(element))) continue;
    if (!onThePage(element) || !paints(element)) continue;
    found.push(element);
  }
  return found;
}

/** A state's line of what the page paints itself (each element named as `describe` names it). */
export function pagePaintsLine(): string {
  const found = paintedByPage().map(describe);
  const listed = found.slice(0, LISTED).join(', ');
  const more = found.length > LISTED ? ` and ${found.length - LISTED} more` : '';
  return `  page paints: ${found.length}${found.length ? ` (${listed}${more})` : ''}`;
}
