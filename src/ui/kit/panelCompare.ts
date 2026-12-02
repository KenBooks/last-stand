// A panel's changes told from what it has (#973, `panel.ts`): a change is sent the engine only where a field
// differs, a text painted again only where its style does.
import type { TextStyle } from '../overlay/paint';

/** Deep value equality for small style/look primitives, tuples, and plain objects (avoids `JSON.stringify` on every
 *  `Panel.style` / `Panel.look` / `Panel.say` follow). */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameValue(a[i], b[i])) return false;
    return true;
  }
  if (Array.isArray(b)) return false;
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  let aCount = 0;
  for (const key in ao) {
    aCount++;
    if (!(key in bo) || !sameValue(ao[key], bo[key])) return false;
  }
  let bCount = 0;
  for (const key in bo) if (key in bo) bCount++;
  return aCount === bCount;
}

/** Whether two texts' styles are alike field for field (their shadows by value). */
export function sameStyle(a: TextStyle | null, b: TextStyle): boolean {
  if (a === b) return true;
  if (!a) return false;
  return sameValue(a, b);
}

/** Whether any of `change`'s fields differs from `now`'s (a list or an object by its parts). */
export function differs<T extends object>(now: T, change: Partial<T>): boolean {
  for (const key in change) {
    if (!sameValue(now[key], change[key])) return true;
  }
  return false;
}
