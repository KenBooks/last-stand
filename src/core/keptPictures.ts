// Pictures painted once and kept by name (a curio's painting, the open books' pages, the shelves' spines), one of each
// for the page whoever paints it (#1506). A room built in a worker paints its own, which crossed to the page as a
// picture of its own beside the page's: the Homestead kept 13 MB more on the GPU than when the page built it, every
// curio's painting twice. So a picture the page has is named as it crosses and the page's own is used
// (`keptOnPage`), and one it hasn't is kept by its name as it arrives (`keepPicture`), for every room and the page
// after it. A kept picture is read alone, never drawn on again: the page's may be the worker's bitmap.

/** each picture kept, by its name */
const KEPT = new Map<string, object>();
/** each kept picture's name */
const NAMES = new WeakMap<object, string>();
/** the names of the pictures the page had as a room's worker was told (the worker's alone) */
let onPage = new Set<string>();

/** The picture named `name`, painted by `paint` the first time it's asked for here. */
export function keptPicture<Picture extends object>(name: string, paint: () => Picture): Picture {
  const kept = KEPT.get(name);
  if (kept) return kept as Picture;
  const painted = paint();
  KEPT.set(name, painted);
  NAMES.set(painted, name);
  return painted;
}

/** The name `picture` is kept by, or null for a picture of no name. */
export const keptName = (picture: object): string | null => NAMES.get(picture) ?? null;

/** Picture `picture` kept as `name`, where nothing is yet: the one kept by that name now (the page's, a room's). */
export function keepPicture(name: string, picture: object): object {
  const kept = KEPT.get(name);
  if (kept) return kept;
  KEPT.set(name, picture);
  NAMES.set(picture, name);
  return picture;
}

/** The page's picture kept as `name` (a room's worker named it as the page's). */
export function pictureKept(name: string): object {
  const kept = KEPT.get(name);
  if (!kept) throw new Error(`no picture kept as "${name}" on the page`);
  return kept;
}

/** The names of every picture kept here, to tell a room's worker (the page's). */
export const keptNames = (): string[] => [...KEPT.keys()];

/** What the page has, as a room's worker is told (the worker's). */
export function heardKept(names: readonly string[]): void {
  onPage = new Set(names);
}

/** Picture `picture`'s name where the page has its own of it, or null (the worker's: what needn't cross). */
export function keptOnPage(picture: object): string | null {
  const name = NAMES.get(picture);
  return name && onPage.has(name) ? name : null;
}
