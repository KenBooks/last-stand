// `npm run lab -- bankfull`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab bankfull`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'load capped and overfilled saves and bank spoils: the weakest alone let go, the rest kept in their order, '
    + 'saved contents, discard counts and zero floor drops; `--canary` reintroduces a floor drop',
  help: 'loads a full and an overfull save, then tests the Bank button with 100 spoils. Both steps keep the best gear '
    + 'across the two capped stores, move nothing more than they must, and discard excess gear without spawning any '
    + 'ground drops.',
  options: {
    canary: { kind: 'switch', help: 'plant a floor drop on return to the Sanctuary, which must be caught' },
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
