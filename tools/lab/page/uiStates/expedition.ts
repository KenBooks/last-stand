// The full picker with one busy hero. Network and control routing are covered
// by wordwatchpreview --battles against a private relay.
import { chooseParty } from '../../../../src/ui/screens/expedition/expedition';
import { role, type Role } from '../../../../src/net/role';
import { session } from '../../../../src/net/session';
import { caught, type Steps } from '../uiKit';
import { boxOf, middleOf } from '../lab';

const part = (name: string) => document.querySelector<HTMLButtonElement>('#expedition .' + name)!;
let previous: Role;
const STATE: Steps = {
  order: 498,
  async open(lab) {
    previous = role.current;
    role.current = 'host';
    for (const [i, tag] of ['Linden', 'Maple', 'Robin', 'Hawthorn', 'Elowen', 'Alder', 'River'].entries()) {
      const id = 'lab-villager-' + i;
      (session.peers as Map<string, unknown>).set(id, { id, tag, slot: i + 1, inRun: i === 0, player: null });
    }
    chooseParty('crypt', 1, () => {});
    await lab.step(4);
  },
  async check(canary, lab) {
    const problems: string[] = [];
    for (const name of ['trail-go', 'trail-back', 'trail-all', 'trail-title']) {
      const r = boxOf(part(name));
      if (!r.width || r.bottom > innerHeight + 1 || r.top < -1 || r.left < -1 || r.right > innerWidth + 1)
        problems.push(name + ' not in view');
    }
    await lab.click(middleOf(part('trail-all')));
    await lab.step(4);
    if (canary) part('busy').disabled = false;
    if (!part('busy').disabled) problems.push('Busy hero selectable');
    if (document.querySelectorAll('#expedition .chosen').length !== 4) problems.push('Select all missed');
    return { lines: ['Choose party · eight heroes, one away'], problems };
  },
  canary: caught({ name: 'Busy hero selectable', what: 'an away player enabled' }),
  close() {
    part('trail-back').click();
    for (let i = 0; i < 7; i++) session.peers.delete('lab-villager-' + i);
    role.current = previous;
  },
};
export default STATE;
