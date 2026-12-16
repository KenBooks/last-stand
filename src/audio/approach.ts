// Each player brings one remark on the way to the board, separate from the first move.
import type { Villager } from '../chess/villagers';
import { recording as bertram } from './bertram/poses';
import { recording as hollis } from './hollis';
import { recording as odo } from './odo/poses';
import { lineBag, playVoice } from './speech';

const choices = () => lineBag('arrive1', 'arrive2', 'arrive3');
const arrivals = {
  bertram: { next: choices(), recording: bertram },
  hollis: { next: choices(), recording: hollis },
  odo: { next: choices(), recording: odo },
};

export function approachBoard(id: Villager, stillWalking: () => boolean): void {
  const actor = arrivals[id];
  const line = actor.recording(actor.next());
  playVoice(id === 'hollis' ? 'scholar' : id, 'approach', { ...line, fits: stillWalking });
}
