// PR 1073's test Insights (studying foes in the library, #964). On that PR's preview every class's hero comes to the
// library with a history to try each case on, as a player some way in would: most common foes met and a few left
// unmet, two bosses beaten and the rest not, Insights studied in each state the list shows (on with its budget whole,
// on and part used, run out, switched off with some left) and others met but never studied. The scroll shelf's
// first-visit highlight is left as it is, so it shows till he uses the shelf. Seeded once a hero and save slot;
// `?pr1073Insights=again` seeds it over again (what he studied since is lost). Only on that PR's host, or in a dev
// build with `?pr1073Insights`. Bound by the lines marked "PR 1073" in `profile.ts` (and its entry in `slotData.ts`):
// to remove it, unbind those, as with PR 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { INSIGHT_DEFS } from '../data/insights';
import type { EnemyId } from '../data/enemies';
import { saveKey } from './saveSlots';
import type { ChronicleRecords, Profile } from '../types';

const HOST = 'pr-1073.ls.wellscoped.dev';
/** the address asks for it with this (`?pr1073Insights`, in a dev build), or to seed again (`=again`, on the host too) */
const ASKED = 'pr1073Insights';

/** the common foes he has met in a run (the barkhulk and the brute left unmet: their books stay shut) */
const MET: readonly EnemyId[] = ['husk', 'imp', 'mossback', 'sporecaller', 'thornling', 'witch'];
/** the bosses beaten once (the Cantor opens the Bellwarden too; the rest stay shut) */
const BEATEN: readonly EnemyId[] = ['cantor', 'rootmother'];

/** each Insight studied: how much of its budget is used (0 whole, 1 run out), whether it's on, how often studied */
interface Studied { id: EnemyId; usedShare: number; on: boolean; studied: number }
const STUDIED: readonly Studied[] = [
  { id: 'imp', usedShare: 0, on: true, studied: 1 },
  { id: 'husk', usedShare: 0.6, on: true, studied: 2 },
  { id: 'cantor', usedShare: 0.25, on: true, studied: 1 },
  { id: 'thornling', usedShare: 1, on: false, studied: 1 },
  { id: 'mossback', usedShare: 0.4, on: false, studied: 1 },
];

/** Whether this page seeds the Insights: PR 1073's preview, or a dev build that asks. */
function onPr1073(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has(ASKED);
}

/** Whether the address asks to seed again over what was seeded. */
const askedAgain = (): boolean => new URLSearchParams(location.search).get(ASKED) === 'again';

/** Where it's noted that a class's hero in this save slot was seeded, so it's seeded once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1073-insights.${classId}`);

function wasGiven(classId: string): boolean {
  try {
    return localStorage.getItem(givenKey(classId)) !== null;
  } catch {
    return true;
  }
}

function noteGiven(classId: string): void {
  try {
    localStorage.setItem(givenKey(classId), '1');
  } catch { /* storage unavailable */ }
}

/** The Insights as seeded, the shelf's first visit kept as it was. */
function seeded(shelfSeen: boolean | undefined): NonNullable<Profile['insights']> {
  const known: NonNullable<Profile['insights']>['known'] = {};
  for (const entry of STUDIED) {
    const budget = INSIGHT_DEFS[entry.id]?.budget ?? 0;
    known[entry.id] = { used: Math.round(budget * entry.usedShare), on: entry.on, studied: entry.studied };
  }
  const met = [...new Set<string>([...MET, ...BEATEN])].sort();
  return { met, known, ...(shelfSeen ? { shelfSeen } : {}) };
}

/** Seed a hero's Insights for PR 1073's preview, once (or again when asked): true when it changed the profile. */
export function seedPr1073Insights(p: Profile, isNew: boolean): boolean {
  if (!onPr1073()) return false;
  if (!isNew && !askedAgain() && wasGiven(p.classId)) return false;
  noteGiven(p.classId);
  p.insights = seeded(p.insights?.shelfSeen);
  const chronicle = (p.records.chronicle ??= {} as ChronicleRecords);
  const bosses = (chronicle.bosses ??= {});
  for (const id of BEATEN) bosses[id] = Math.max(bosses[id] ?? 0, 1);
  return true;
}
