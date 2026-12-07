// `npm run lab -- minimap`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab minimap`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the minimap pictured close up as the player sees it (the village by day and at midnight, the crypt and '
    + 'the Thornwood with foes round the hero at its reach), the whole screen at two of them, each checked drawn and '
    + 'inside the window; `--ab` holds each picture to main\'s (`--only crypt` the stands so named)',
  help: 'the minimap pictured close up in the village and each battleground; --ab beside main\'s',
  options: {
    only: { kind: 'text', usage: 'name', help: 'the stands whose name holds this alone' },
    canary: { kind: 'switch', help: 'the minimap\'s column put away at each stand, which each must catch' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('minimapHere', { only: options.only ?? '', canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('minimap'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
