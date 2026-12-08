// `npm run lab -- ales`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab ales`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the three beers of the tavern (Oakheart Ale, Quickstep Cider, Bramblebite Bitter): each served and drunk '
    + 'by E, a new one taking the place of the last, then in a run the health, walk and hit of the hero under each '
    + 'against none (5% on its own figure alone), their mugs pictured side by side and the replies of Bertram within '
    + 'the window (`--canary`: each beer left out as it is measured)',
  help: 'the three beers of the tavern: drunk, and the 5% of each measured in a run',
  options: {
    canary: { kind: 'switch', help: 'each beer left out as it is measured, which must be caught' },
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
