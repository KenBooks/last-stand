// `npm run lab -- swallow`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, picturePairs, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the views a moment of the husk's fall may be pictured from: close-ups framed on it, and the game's own */
const VIEWS = ['left', 'front', 'right', 'above'];
/** the game's views it may be played in, each pictured too as the player sees it */
const GAME_VIEWS = ['top', 'third', 'first'];

/** `lab swallow`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Hollow Star follows a husk into the core frame by frame (`--canary` stretches it too soon), then checks '
    + 'the catch limit, pull and damage on a pack with a brute, an elite and a boss.',
  help: 'Check Hollow Star on a mixed pack and picture a husk falling into the core in tools/lab/out/swallow',
  // (`check --every`'s command line: the mage's black hole)
  audit: ['--class', 'mage'],
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'mage' },
    views: {
      kind: 'list',
      usage: 'a,b',
      choices: VIEWS,
      default: 'above',
      help: `the close-ups framed on the husk each moment of its fall is pictured from: ${VIEWS.join(', ')}`,
    },
    view: {
      kind: 'choice',
      usage: 'view',
      choices: GAME_VIEWS,
      default: 'third',
      help: `the game's view the cast is played in, pictured too as the player sees it: ${GAME_VIEWS.join(', ')}`,
    },
    canary: {
      kind: 'switch',
      help: 'every caught foe drawn out by its fall\'s share as the old fall drew it, far out too: it must be caught',
    },
  },
  each(side, options) {
    return side.command('swallow', { canary: Boolean(options.canary), views: options.views, view: options.view });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('swallow'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
