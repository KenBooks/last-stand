// `npm run lab -- folktalk`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab folktalk`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each of the village\'s folk talked to and pictured: what he says and offers, the replies up as the card '
    + 'opens, his words short (`--canary` holds the replies back).',
  help: "each of the village's folk talked to by E in his room and pictured as his card opens and one answer deeper: "
    + 'the report lists what he says and offers, and fails where the replies come late or he runs on',
  options: {
    canary: { kind: 'switch', help: 'hold the replies back as the card opens, which must be found' },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('folkTalk', { canary: Boolean(options.canary) }),
  finish: (results, options, session) => textWithPictureFiles(results, session.outFor('folktalk')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
