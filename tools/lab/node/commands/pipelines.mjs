// `npm run lab -- pipelines`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** frames of the lobby drawn before what was drawn with is read */
const FRAMES = 120;

/** `lab pipelines`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the engine\'s scene pipelines the boot asks for, step by step and by kind (whole, after the depth, '
    + 'depth first, shadow, sprites), against those the lobby\'s frames then draw with: what the loading screen '
    + 'waits for that nothing draws, and every house\'s room handed over again once its folk are seated (none '
    + 'may ask for a pipeline anew). `--boot-resolution` checks startup with a saved resolution',
  help: 'the engine\'s scene pipelines asked for under the loading screen (src/engine/pipelinesAside.ts), each '
    + 'boot step\'s by kind, and how many of them the lobby\'s frames draw with; the loading screen waits for every '
    + 'one (an Adreno 810 waited out its 12 s budget at "Warming the hearth", trace DMDE-1E1R). Run it with --cold '
    + 'and --boot verylow for a phone\'s boot',
  options: {
    'boot-resolution': {
      kind: 'choice',
      choices: ['1', '0.75', '0.5', '0.25'],
      usage: '1|0.75|0.5|0.25',
      help: 'the saved resolution used on the first frame. Use with --boot verylow to check scaled startup',
    },
    frames: {
      kind: 'number',
      help: `frames of the lobby drawn before reading what was drawn with (${FRAMES})`,
    },
    canary: {
      kind: 'switch',
      help: 'what was drawn forgotten and no frame drawn: every pipeline must read as never drawn; and a hidden '
        + 'mesh of a look of its own hung in the library once its folk are seated, which must be named',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('pipelines', {
      frames: options.frames ?? FRAMES,
      canary: Boolean(options.canary),
      bootResolution: options['boot-resolution'],
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
