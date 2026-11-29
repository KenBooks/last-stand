// `npm run lab -- frenzy`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab frenzy`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: "the berserker's Frenzy as the game plays it: a foe's blow builds one stack whatever it deals (none, huge, "
    + 'warded; none past the cap or for a lingering tick), Wrath casts again at once, Bloodrush is free at a full '
    + 'Frenzy (its key tapped through its own dashes chaining them, held a dash as each ends and never one a frame, '
    + 'its cooldown gone once a punch fills the Frenzy) '
    + 'and builds and holds none, a full Frenzy regenerates twice as fast (three times at Unchained\'s 15), an '
    + 'armed warrior builds nothing; Rampage builds 5% a punch landed and nothing at the air. '
    + '`--canary` gives Bloodrush its cooldown back at a full Frenzy and must catch it.',
  help: "blows taken, Wrath's and Bloodrush's cooldowns, Bloodrush's hits and a full Frenzy's regeneration",
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    canary: { kind: 'switch', help: 'give Bloodrush its cooldown back at a full Frenzy and detect it' },
  },
  each(side, options) {
    return side.command('frenzy', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
