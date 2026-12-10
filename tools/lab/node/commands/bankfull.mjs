// `npm run lab -- bankfull`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab bankfull`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'bank into full stores, including a legacy overfull stash: check quality displacement, the bank summary, '
    + 'the saved stores and private, recoverable overflow on the Sanctuary floor; `--canary` removes a kept item',
  help: 'fills the inventory and overfills the stash as older saves could, then banks a bag of 100 through the wave’s '
    + 'Bank button. The best gear stays in the capped stores and only the weakest overflow reaches the Sanctuary floor.',
  options: {
    canary: { kind: 'switch', help: 'take one banked item out of the profile once the bank is made, which must be caught' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('bankFull', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
