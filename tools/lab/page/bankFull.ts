// `lab bankfull`: clear a wave and bank a mixed bag into full stores. The best items stay carried, the next fit in
// the stash, and the weakest gear is discarded without dropping anything in the arena or Sanctuary.
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes/index';
import { RARITIES } from '../../../src/data/items';
import { RUN } from '../../../src/data/balance';
import { gainLoot, startRun } from '../../../src/game/run';
import { groundDrops, throwItem } from '../../../src/game/groundItems';
import { byValue, makeItem } from '../../../src/loot/items';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import type { Fixture, Lab, Report } from './lab';
import type { Item } from '../../../src/types';

export interface BankFullOptions {
  fixture: Fixture;
  /** Reintroduce a drop on return, which the regression check must catch. */
  canary: boolean;
}

/** the bag banked: the report's some 100 */
const BAG = 100;
/** frames the lab waits on a step of the game's (a run's start, the summary) */
const WAIT = 900;

/** `count` items of the hero's class, every rarity in turn. */
function itemsOf(count: number, ilvl: number): Item[] {
  const cls = CLASSES[G.profile.classId];
  return Array.from({ length: count }, (_, i) => makeItem({ cls, rarity: RARITIES[i % RARITIES.length].id, ilvl }));
}

async function click(lab: Lab, selector: string): Promise<void> {
  await lab.until(() => !!document.querySelector<HTMLElement>(selector)?.checkVisibility(), WAIT,
    `bankfull: ${selector} never showed`);
  await lab.clickOn(document.querySelector<HTMLElement>(selector)!);
}

/** The wave cleared with no fight (its foes never sent), so the choice after it shows. */
async function clearWave(lab: Lab): Promise<void> {
  const run = G.run!;
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', 30, 'bankfull: the countdown never ended');
  run.queue = [];
  run.boss = null;
  await lab.until(() => run.phase === 'cleared', 60, 'bankfull: the wave never cleared');
}

/** Compare actual membership, independent of UI ordering. */
const ids = (items: Item[]): string => items.map((it) => it.id).sort().join(',');

/** Both stores reload exactly and banking never spawns a floor item. */
export async function bankFull(lab: Lab, options: BankFullOptions): Promise<Report> {
  await lab.setup(options.fixture);
  const p = G.profile;
  p.inventory = itemsOf(RUN.stores.inventory, 5);
  // Match the reported save left at 53/40 by the old bank.
  p.stash = itemsOf(RUN.stores.stash + 13, 5);
  saveProfile(p);
  const inventory = p.inventory.slice();
  const stash = p.stash.slice();

  if (!G.run) startRun(1);
  lab.letWavesCome();
  await lab.until(() => G.mode === 'run' && G.run?.phase === 'countdown', WAIT, 'bankfull: the run never started');
  for (const item of itemsOf(BAG, 1)) gainLoot(item);
  await clearWave(lab);
  const bag = G.run!.bag.slice();
  if (bag.length < BAG) throw new Error(`bankfull: the run held only ${bag.length} of the ${BAG} items gained`);
  const candidates = [...inventory, ...bag].sort(byValue);
  const carried = candidates.slice(0, RUN.stores.inventory);
  const chestCandidates = [...stash, ...candidates.slice(RUN.stores.inventory)].sort(byValue);
  const kept = chestCandidates.slice(0, RUN.stores.stash);
  const overflow = chestCandidates.slice(RUN.stores.stash);
  if (!carried.some((it) => bag.includes(it)) || !kept.some((it) => inventory.includes(it))) {
    throw new Error('bankfull: the fixture did not make spoils and older gear compete for both stores');
  }

  await click(lab, '#decision .bank');
  await lab.until(() => !!document.querySelector<HTMLElement>('#btn-summary')?.checkVisibility(), WAIT,
    'bankfull: the summary never showed');
  const receipt = document.querySelector('#summary .sm-sub')?.textContent ?? '';
  if (groundDrops().length) throw new Error('bankfull: bank overflow appeared in the arena');
  await click(lab, '#btn-summary');
  await lab.until(() => G.mode === 'menu' && !G.run, WAIT, 'bankfull: the summary never returned to the village');
  await lab.step(30);
  if (options.canary) throwItem(overflow[0]);

  const expectedReceipt = `${carried.filter((it) => bag.includes(it)).length} in inventory, `
    + `${kept.filter((it) => bag.includes(it)).length} in stash`;
  const floor = groundDrops();
  const reloaded = loadProfile(p.classId);
  const problems: string[] = [];
  if (!receipt.includes(expectedReceipt) || !receipt.includes(`Discarded ${overflow.length} lower-ranked`)) {
    problems.push(`bank summary misreported placement: ${receipt}`);
  }
  if (ids(p.inventory) !== ids(carried)) problems.push('the inventory did not keep its best 40 candidates');
  if (ids(p.stash) !== ids(kept)) problems.push('the stash did not keep its best 40 candidates');
  const floorProblem = 'banking spawned gear on the Sanctuary floor';
  if (floor.length) problems.push(floorProblem);
  if (ids(reloaded.inventory) !== ids(carried) || ids(reloaded.stash) !== ids(kept)) {
    problems.push('the save did not reload both stores exactly');
  }

  const result = `${bag.length} spoils banked into 40/53 stored items: ${expectedReceipt}, ${overflow.length} discarded, ${floor.length} items on the floor`;
  if (!options.canary) return { text: result, problems };
  return {
    text: `${result}\ncanary: ${problems.join(', ')}`,
    problems: problems.includes(floorProblem) ? problems.filter((problem) => problem !== floorProblem)
      : [...problems, 'the canary floor drop went unseen'],
  };
}
