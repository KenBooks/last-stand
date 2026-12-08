// PR 1304's test trophies (the Homestead as one room). On that PR's preview every hero has beaten every boss once, so
// all the trophies hang on the Hall's walls and in its cabinet as they're looked over. Only on that PR's host, or in a
// dev build with `?pr1304Trophies`. Bound by the lines marked "PR 1304" in `profile.ts`: to remove it, unbind those,
// as with PR 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { TROPHIES } from '../data/houses';
import type { ChronicleRecords, Profile } from '../types';

const HOST = 'pr-1304.ls.wellscoped.dev';

/** Whether this page is PR 1304's preview (or a dev build asked to act as it). */
function onPr1304(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1304Trophies');
}

/** Count each boss with a trophy as slain once, where it never was. True when it changed the profile. */
export function seedPr1304Trophies(p: Profile): boolean {
  if (!onPr1304()) return false;
  const chronicle = (p.records.chronicle ??= {} as ChronicleRecords);
  const bosses = (chronicle.bosses ??= {});
  let changed = false;
  for (const id of Object.keys(TROPHIES) as (keyof typeof bosses)[]) {
    if (bosses[id]) continue;
    bosses[id] = 1;
    changed = true;
  }
  return changed;
}
