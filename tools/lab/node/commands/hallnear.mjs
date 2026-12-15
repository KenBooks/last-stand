// `npm run lab -- hallnear`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab hallnear`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the other heroes asked for as he nears the village\'s hall, '
    + 'and not out on the square past its reach (the heroes made cold first, `chill`)',
  help: 'the other heroes asked for within reach of the hall\'s door (`want` in src/game/village.ts): '
    + 'left to something else to ask, a return\'s plinths stood empty',
  options: {
    canary: {
      kind: 'switch',
      help: 'stood out on the square where he\'s checked near the hall: must be caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('hallNear', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
