// `npm run lab -- ales`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab ales`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Foxrun Red, the tavern\'s speed beer: bought by its reply in Bertram\'s talk and drunk by E, the walk in a '
    + 'run timed with W held with it and without (5% quicker), both beers\' boosts at once, their mugs pictured side by '
    + 'side, the talk\'s replies within the window, and nothing left after the run (`--canary`: the boost taken off '
    + 'before the walk is timed)',
  help: "the tavern's speed beer: bought, drunk, and the walk timed with and without it",
  options: {
    canary: { kind: 'switch', help: 'the boost taken off before the walk is timed, which must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('ales', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('ales'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
