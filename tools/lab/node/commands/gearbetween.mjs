// `npm run lab -- gearbetween`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab gearbetween`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the inventory between a run\'s waves: I opens it at the choice after a wave, none of the run\'s bag '
    + 'shown, a swap keeping his health\'s share, and an item thrown on the battleground\'s floor lost as the next '
    + 'wave begins and at a bank (nowhere: floor, stores, gear, save); `--canary` keeps a thrown item',
  help: 'a solo run whose waves clear with no fight: at wave 1\'s choice I opens the inventory, an item is equipped '
    + 'and another thrown by a Shift-click, then C; at wave 2\'s another is thrown, then B and back to the village. '
    + 'Each thrown item must be nowhere once the choice goes, and the bag\'s finds all banked',
  options: {
    canary: { kind: 'switch', help: 'put the item thrown before the bank back in his inventory, which must be caught' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('gearBetween', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
