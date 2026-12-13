// Shared entry for checks that need a real practice run, including the quest tracker and ale boost.
import { G } from '../../../src/state';
import { backToWarTable } from '../../../src/game/rooms';
import { villageCardOf } from '../../../src/ui/villageCard';
import type { Lab } from './lab';

/** Stand at the table as after a run, open it with E and choose Custom Battle. */
export async function openCustomBattle(lab: Lab): Promise<void> {
  backToWarTable(G.player.slot);
  await lab.until(() => G.arena.room === 'records', 900, 'the Homestead never opened');
  await lab.step(15);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.until(() => villageCardOf()?.use === 'warTable', 90, 'E never opened the War Table');
  await lab.step(16);
  await lab.clickOn(document.querySelector('.war-mode[data-m="custom"]')!);
  await lab.step(18);
}
