// `npm run lab -- curiosave`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab curiosave`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the save slot\'s curios kept through what a player does (src/loot/decor.ts): bought, set out, moved and '
    + 'put away, then the page read again from storage as a reload reads it, the hero switched and switched back, '
    + 'the save slot switched and back, a run banked and one lost, the hall of heroes opened on another hero, '
    + 'another tab writing a hero; after each step what the slot owns and where each piece stands must be what was '
    + 'last kept (`--canary`: a step\'s write left out).',
  help: 'the save slot\'s curios after each thing a player does: owned and arranged as last kept',
  options: {
    canary: { kind: 'switch', help: 'leave out one step\'s keeping, which must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('curioSaves', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
