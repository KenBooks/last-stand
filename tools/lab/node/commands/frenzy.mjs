// `npm run lab -- frenzy`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab frenzy`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: "the berserker's Frenzy as the game plays it: a foe's blow builds one stack whatever it deals (none, huge, "
    + 'warded; none past the cap or for a lingering tick), Wrath casts again at once, Bloodrush is free at a full '
    + 'Frenzy (its key tapped through its own dashes chaining them, held one dash a hold, '
    + 'its cooldown gone once a punch fills the Frenzy) but each cast within its cooldown costs twice the last, '
    + 'its own cost back only once its whole cooldown has run since the last cast, the Frenzy held full, '
    + 'its card saying the raised cost in red and coming down with it as it shows, '
    + 'and builds and holds none, a full Frenzy regenerates twice as fast (three times at Unchained\'s 15), an '
    + 'armed warrior builds nothing; Rampage builds 5% a punch landed and nothing at the air. '
    + '`--canary cooldown` gives Bloodrush its cooldown back at a full Frenzy, `--canary cost` its cost the same at '
    + 'every cast, and each must be caught.',
  help: "blows taken, Wrath's and Bloodrush's cooldowns, Bloodrush's raised costs and hits, and a full Frenzy's "
    + 'regeneration',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    canary: {
      kind: 'choice',
      choices: ['cooldown', 'cost'],
      usage: 'cooldown|cost',
      help: "plant a fault the measure must catch: Bloodrush's cooldown back at a full Frenzy (cooldown), or its cost "
        + 'the same at every cast within its cooldown (cost)',
    },
  },
  each(side, options) {
    return side.command('frenzy', { canary: options.canary ?? null });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
