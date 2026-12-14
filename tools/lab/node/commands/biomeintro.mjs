// `npm run lab -- biomeintro`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab biomeintro`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Crypt and Thornwood first visits, camera motion, brightness, countdown, pause and return, '
    + 'first-person keyboard and touch skips, reduced motion and screen sizes (`--canary`: ignored holds only)',
  help: 'Check and picture the first solo visit to both battlegrounds and the return to play.',
  options: {
    canary: { kind: 'switch', help: 'Run only the ignored keyboard and touch hold checks.' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('biomeIntroHere', { canary: Boolean(options.canary) }, {
      ms: 120_000, at: 'the two battlegrounds', setBy: 'biomeintro.mjs',
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('biomeintro'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
