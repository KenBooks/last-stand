// `npm run lab -- wearswaps`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab wearswaps`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'gear put on and taken off by drag with the inventory full or one cell free: worn gear onto a stored piece '
    + 'swaps, a two-hander over a one-hander and a shield needs one free cell, a shield or a one-hander over a '
    + 'two-hander none, the second piece off into the stash only where it\'s open, a refused click said '
    + '(Inventory full), a '
    + 'worn one-hander to the other hand; `--canary swaps|silent`',
  help: 'at the chest, a warrior with his inventory full (or one cell free) drags as a player does: worn gear onto '
    + 'a stored piece, stored pieces onto the equipment slots (at the chest and away from it), '
    + 'a worn one-hander to the '
    + 'other hand, a worn piece and a two-hander clicked with no room. After each it '
    + 'reads what he wears and the inventory as drawn: each piece where the wearing rules put it, every other item '
    + 'in its cell, and what took the drop lit while it was held (a refused drop dark).',
  options: {
    canary: {
      kind: 'choice',
      choices: ['swaps', 'silent'],
      usage: 'swaps|silent',
      help: 'plant a fault its step must catch: worn gear never swaps (swaps), or nothing said where a click is '
        + 'refused for want of a cell (silent)',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('wearSwaps', { fixture: fixtureFrom(options), canary: options.canary });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('wearswaps'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
