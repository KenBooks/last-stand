// A class kept on the body (or another element) while an element of the page shows, for the page's styles to read in
// place of `body:has(#x:not(.hidden))`. With one `:has()` anchored on the body, the browser looks again at the
// styles of the whole page at every element added or removed and every `hidden` written anywhere in it: 0.6 ms of
// each such write on a desktop, paid in the bag's opening frame for the minimap's title written again
// (`lab bagopen`: "a change to the page costs no styles", docs/agents/ui-bag-open.md). The kit's modals have
// `ui/kitShown.ts`.

/** `mark` kept on `on` (the body) from now on while `element` isn't `.hidden`, whatever shows and hides it. */
export function markWhileShown(element: Element, mark: string, on: Element = document.body): void {
  const set = (): void => {
    const shown = !element.classList.contains('hidden');
    if (on.classList.contains(mark) !== shown) on.classList.toggle(mark, shown);
  };
  new MutationObserver(set).observe(element, { attributes: true, attributeFilter: ['class'] });
  set();
}
