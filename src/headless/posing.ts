// How the server poses its foes: every step, as a host whose foes are in view poses them each frame. Nothing is in
// view on the server, and at a level that poses an unseen foe in turns (Very low's `poseEvery`) a boss's attack read
// from its bones (the Stag's antler tips, the Twins' throwing hand) read them as its last turn left them. The level
// the fight reads (the quality swap's `qualityLevel`); `lab fight`'s canary sets Very low's turns again.
import type { QualityLevel } from '../data/quality';

let level: QualityLevel = 'high';

/** the level the server's fight reads */
export const posingLevel = (): QualityLevel => level;
/** Poses an unseen foe in turns again, as Very low does (`lab fight`'s canary), or every step. */
export function poseInTurns(inTurns: boolean): void {
  level = inTurns ? 'verylow' : 'high';
}
