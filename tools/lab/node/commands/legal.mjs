// `npm run lab -- legal`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab legal`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'gear and hits held to what honest play makes (#1058): every class\'s honest rolls and a signed save kept '
    + 'as they are; a save typed up to 20000% cut down and named a cheater\'s, signed or not; forged gear adding up '
    + 'to no more than a full legal set; gear sent past its sender\'s reach cut to it; each skill\'s hits under the '
    + 'co-op cap; `--canary` leaves the typed value in the save',
  help: 'what the game holds legal: honest rolls of every class, slot, rarity and level untouched, a hero\'s save '
    + 'signed and loaded back unchanged, an item typed up in the save cut down to its legal roll and named a '
    + 'cheater\'s (checksum failing, or taken off), forged gear\'s sum held, an item sent past its sender\'s reach '
    + 'cut, and each skill the hero can cast cast at foes, every hit under the most a co-op host deals of it',
  options: {
    canary: { kind: 'switch', help: 'leave the save\'s edited item as it was typed, which must be caught' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('legal', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
