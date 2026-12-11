// `npm run lab -- knownlands`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab knownlands`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the library\'s framed chart of the Known Lands (Kenneth\'s map, src/world/knownLands.ts): on the wall '
    + 'as the room is built, fitted to its picture\'s shape, and read stood before it through the eyes and over the '
    + 'shoulder at every level (texels a screen pixel; its brightness and warmth as drawn against the picture\'s), '
    + 'pictured close and with its wall; `--canary` writes it at half size and tints it orange',
  help: 'the library\'s chart of the Known Lands where the player reads it, its sharpness and its colours',
  options: {
    canary: {
      kind: 'switch',
      help: 'the chart written at half its size (blurred) and tinted the firelight\'s orange (washed): both caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('knownLands', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('knownlands'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
