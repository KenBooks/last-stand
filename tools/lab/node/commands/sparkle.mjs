// `npm run lab -- sparkle`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithSheetEach } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the places `page/sparklePlaces.ts` walks, by their labels */
const PLACE_LABELS = ['merchant', 'library', 'records', 'tavern', 'square-night', 'square-day', 'forest', 'crypt'];

/** `lab sparkle`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the glossy things of every house\'s room, the village by night and by day and both battlegrounds (Odo\'s '
    + 'bottles, glass, metal, potions) as the player walks and strafes past them through the eyes and over the '
    + 'shoulder, the game\'s clock still and the camera moved a walk\'s step a frame, every frame drawn and read: each '
    + 'thing\'s highlight light frame by frame, none flickering or blinking as a highlight narrower than a pixel does '
    + '(specular aliasing), those that do ranked (in full in `commands/sparkle.md`)',
  help: 'every place\'s glossy things read for sparkle as he walks past them, the offenders ranked',
  options: {
    canary: {
      kind: 'switch',
      help: 'put a speck of white light on a glossy thing in one frame of two, which must be read as sparkling',
    },
    levels: {
      kind: 'list',
      usage: 'a,b',
      choices: ['high', 'medium', 'low', 'verylow'],
      help: 'the quality levels each walk is read at (high by default)',
    },
    places: {
      kind: 'list',
      usage: 'a,b',
      choices: PLACE_LABELS,
      help: 'the places walked (all by default)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { canary, levels, places } = options;
    return side.command('sparkle', { canary: Boolean(canary), levels, places });
  },
  // (its moments written a sheet each, each side's apart: each place's strip of the screen's middle, held to the other
  // side's, and its strip round its worst thing)
  finish(results, options, session) {
    return textWithSheetEach(results, session.outFor('sparkle'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
