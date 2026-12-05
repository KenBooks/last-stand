// `npm run lab -- barshow`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab barshow`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the bottom bar read off the frame, frame by frame, after the bag is opened and shut by I and after the '
    + 'window goes full screen and comes back, each the first time and again: every frame after an event must be '
    + 'the picture the bar settles on (`--canary`: a few paints a frame; one set of pieces kept, none made ahead)',
  help: 'the bottom bar as drawn after it is shown anew (src/ui/bottomBar.ts, src/ui/barSculptArt.ts): the strip '
    + 'along the foot of the window read each frame and held to the frame the bar settles on, over the pixels the '
    + 'bar itself draws; a frame still apart from it is a redraw the player sees',
  options: {
    canary: {
      kind: 'switch',
      help: 'the paints held to a few a frame, then one set of pieces kept with none made ahead: each must be caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('barShow', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('barshow'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
