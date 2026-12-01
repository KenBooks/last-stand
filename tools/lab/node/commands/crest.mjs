// `npm run lab -- crest`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab crest`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village\'s crest blown away by the wind, drawn by the engine (frames counted): its first blow on the '
    + 'canvas the boot made at its start, blows at High and at Very low, one with reduced motion faded; the loading '
    + 'screen\'s exit\'s canvas made at High and at Very low',
  help: 'the village\'s crest blown away as the lobby shows it (src/ui/crestBlow.ts), drawn by the engine on a canvas '
    + 'of its own (Bulwark\'s wind.rs): its first blow must be on the canvas the boot made at its start, the blows at '
    + 'High and at Very low by the wind, each drawn by the engine in some frames, and one with reduced motion faded; '
    + 'and the loading screen\'s exit made its canvas at High and at Very low (it blows at every level)',
  options: {
    canary: {
      kind: 'switch',
      help: 'the device marked too slow for the wind for the Very low blow and the Very low exit: the blow fades and '
        + 'no canvas is made, both caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('crest', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
