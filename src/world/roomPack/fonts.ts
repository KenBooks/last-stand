// The game's typefaces in a room's worker (#1506): a sign, a board or a page a builder letters there is drawn in
// Cinzel and Alegreya Sans as on the page, never in a fallback (a worker has none of the page's fonts: the library's
// banner was set in Georgia). The page names the stylesheet it links (`fontSheet` in roomWorker.ts), and the
// worker adds its faces to its own set and loads the weights the rooms letter in (`loadFonts`): fetched as the page
// fetched them, from the browser's cache or the offline worker's.

/** The families the rooms letter in (`DISPLAY`, `BODY` in rooms.ts). */
const FAMILIES = ['Cinzel', 'Alegreya Sans'];

/** Each @font-face of a stylesheet's text, its descriptors by name. */
function fontFaceRules(css: string): Record<string, string>[] {
  return css.split('@font-face').slice(1).map((block) => {
    const descriptors: Record<string, string> = {};
    for (const [, name, value] of block.matchAll(/([a-z-]+)\s*:\s*([^;}]+);/g)) descriptors[name] = value.trim();
    return descriptors;
  });
}

/** The faces of the rooms' families in stylesheet `css`, each added to `fonts`; the fonts to load, one a weight. */
function addFaces(fonts: FontFaceSet, css: string): string[] {
  const wanted = new Set<string>();
  for (const rule of fontFaceRules(css)) {
    const family = rule['font-family']?.replace(/['"]/g, '');
    if (!family || !FAMILIES.includes(family) || !rule.src) continue;
    const weight = rule['font-weight'] ?? 'normal';
    const style = rule['font-style'] ?? 'normal';
    fonts.add(new FontFace(family, rule.src, { style, weight, unicodeRange: rule['unicode-range'] ?? 'U+0-10FFFF' }));
    wanted.add(`${style} ${weight} 16px '${family}'`);
  }
  return [...wanted];
}

let loading: Promise<void> | null = null;

/** The rooms' typefaces from stylesheet `sheet` loaded in this worker (once: asked again, the same promise). A sheet
 *  that can't be read leaves the fallbacks, as the page has them before its fonts come. */
export function loadFonts(sheet: string | null): Promise<void> {
  if (loading) return loading;
  const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
  if (!sheet || !fonts) return (loading = Promise.resolve());
  loading = (async () => {
    const response = await fetch(sheet);
    if (!response.ok) return;
    const wanted = addFaces(fonts, await response.text());
    await Promise.all(wanted.map((font) => fonts.load(font)));
  })().catch(() => {});
  return loading;
}
