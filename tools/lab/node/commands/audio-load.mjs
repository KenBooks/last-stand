import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'stress the live effects mix and music while rendering particles at 20 FPS',
  summary: 'live Web Audio during a particle-heavy 20 FPS fight fixture. Counts overlapping sources, '
    + 'finished feedback loops, and whether music and important cues still play',
  options: { ...COMMON_OPTIONS },
  each(side) {
    return side.command('audioLoad');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
