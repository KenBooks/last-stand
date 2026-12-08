// `npm run lab -- resolution`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab resolution`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the pause menu\'s Resolution draws what it says at every quality level, its Auto the level\'s share',
  help: 'presses each choice of the pause menu\'s Resolution (Auto, 100%, 75%, 50%, 25%) and each level of '
    + 'Graphics, and reads the engine\'s scene: Auto must draw the level\'s share, a fixed choice its own at every '
    + 'level and through Auto\'s steps, and the row must say what is drawn; a Resolution kept from before #1256 must '
    + 'be let go as the game boots. Run on a phone\'s and a desktop\'s screen: --screens 1920x1080@1,832x384@3.75',
  options: {
    canary: {
      kind: 'switch',
      help: 'the scene lowered to the level\'s share after every switch, as a cap would: each fixed choice off '
        + 'the level\'s share must be caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('resolution', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
