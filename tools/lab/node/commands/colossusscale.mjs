// `npm run lab -- colossusscale`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab colossusscale`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: "the warrior's Colossus Form at wave 1, 20 and 60 (docs/agents/colossus-form.md): a step against that "
    + "wave's husk and brute takes at least its share of each one's life, a boss's smaller share of its own at "
    + 'every wave; a blow\'s share taken falls from 0.6 to 0.45 and the step\'s ring widens, a husk past the first '
    + 'wave\'s ring struck only once it reaches it (`--canary`: the old flat 60 a step, which must fail at wave 60)',
  help: "Colossus Form's step at wave 1, 20 and 60 (--class warrior): what it takes off that wave's foes and a "
    + "boss, as shares of their life, a blow's share taken and the ring's reach",
  audit: ['--class', 'warrior'],
  options: {
    canary: { kind: 'switch', help: 'the step dealing the old flat 60: must fail at the late waves' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
  },
  each(side, options) {
    return side.command('colossusScaling', { fixture: fixtureFrom(options), canary: !!options.canary });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
