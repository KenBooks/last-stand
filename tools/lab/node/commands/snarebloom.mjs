// `npm run lab -- snarebloom`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab snarebloom`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the ranger\'s Snarebloom Arrow (#1056) loosed as the player looses it: at a pack (six husks, an elite '
    + 'husk, a Cinder Brute, the biome\'s boss) at full draw and at a tap, and at a husk beside him; every foe it '
    + 'caught must stand where it was caught (5 cm at most) for its kind\'s time (the draw\'s, an elite or big foe '
    + 'half, a boss half a second), a rooted foe must take a quarter more from a hit, and a husk rooted at his side '
    + 'must still strike (`--canary`: rooted husks walk on, which must be caught)',
  help: 'the ranger\'s Snarebloom Arrow (--class ranger) drawn and loosed at a pack, the foes it roots followed: how '
    + 'long each is held and how far it moves meanwhile, the extra damage a rooted foe takes, and a rooted husk '
    + 'beside him still striking',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    canary: {
      kind: 'switch',
      help: 'every rooted husk walked on at its pace, as a root that let it walk would: it must be caught',
    },
  },
  each(side, options) {
    return side.command('snarebloom', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
