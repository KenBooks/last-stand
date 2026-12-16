// A goodbye belongs to the room being left, even if the player lets go of the door.
import { offDuty } from '../chess/villagers';
import { on } from '../events';
import { holdShare, objectNear } from '../game/village';
import { G } from '../state';
import { recording as bertram } from './bertram/poses';
import { recording as hollis } from './hollis';
import { recording as odo } from './odo/poses';
import { hush, lineBag, playVoice } from './speech';

const shop = lineBag('leave1', 'leave2', 'leave3', 'leave4', 'leave5');
const tavern = lineBag('leave1', 'leave2', 'leave3');
const library = lineBag('leave1', 'leave2', 'leave3');

let departing = false;
on('roomShown', () => { departing = false; });

/** Stay quiet after the first goodbye until the hero moves out of reach. */
export function stepFarewell(playing: boolean): boolean {
  const room = G.arena.room;
  if (room !== 'merchant' && room !== 'tavern' && room !== 'library') return false;
  const door = objectNear();
  const atDoor = door?.use === 'leave' && door.room === room;
  if (!atDoor) departing = false;
  if (playing || offDuty(room === 'merchant' ? 'odo' : room === 'tavern' ? 'bertram' : 'hollis')) {
    hush('farewell');
    return false;
  }
  if (departing || !atDoor) return departing;
  // The stand is 0.8 m away. A hold also works from the door's full reach.
  const { x, z } = G.player.pos;
  if (!holdShare() && Math.hypot(x - door.at[0], z - door.at[1]) > 0.95) return false;
  departing = true;
  if (room === 'merchant') playVoice('odo', 'farewell', odo(shop()));
  else if (room === 'tavern') playVoice('bertram', 'farewell', bertram(tavern()));
  else playVoice('scholar', 'farewell', hollis(library()));
  return true;
}
