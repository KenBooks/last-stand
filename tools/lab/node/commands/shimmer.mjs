// `npm run lab -- shimmer`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithSheetEach } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the places `page/sparklePlaces.ts` walks, by their labels */
const PLACE_LABELS = ['merchant', 'library', 'records', 'tavern', 'square-night', 'square-day', 'forest', 'crypt'];

/** `lab shimmer`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'what is thinner than a pixel or two in every house\'s room, the village by night and by day and both '
    + 'battlegrounds (a slit between the palisade\'s logs, a pole, a twig) as the player walks and strafes past it, '
    + 'the game\'s clock still and the camera moved a walk\'s step a frame (`lab sparkle`\'s walks): each part read by '
    + 'the frame drawn with it and without it, its slits and strands two pixels wide at most weighed by what they '
    + 'show, frame by frame, none flickering or blinking as one narrower than a pixel does (geometric aliasing), '
    + 'those that do ranked (in full in `commands/shimmer.md`)',
  help: 'every place\'s thin slits and strands read for shimmer as he walks past them, the offenders ranked',
  options: {
    canary: {
      kind: 'switch',
      help: 'stand a dark board with a slit 2 mm wide before each walk, a white panel behind, which must shimmer',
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
    walks: {
      kind: 'list',
      usage: 'a,b',
      help: 'the walks read in each place, by their labels (eyes-strafe-0...; all by default)',
    },
    parts: {
      kind: 'list',
      usage: 'a,b',
      help: 'the parts read in each walk, by their names (fence...), in place of those its runs choose',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { canary, levels, places, walks, parts } = options;
    return side.command('shimmer', { canary: Boolean(canary), levels, places, walks, parts });
  },
  // (its moments written a sheet each, each side's apart: each place's strip of the screen's middle, held to the other
  // side's, and its strip round its worst part)
  finish(results, options, session) {
    return textWithSheetEach(results, session.outFor('shimmer'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
