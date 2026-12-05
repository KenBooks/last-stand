// `npm run lab -- barshow`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab barshow`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the bottom bar read off the frame, frame by frame, after the bag is opened and shut by I and after the '
    + 'window goes full screen and comes back, each the first time and again: every frame after an event must be '
    + 'the picture the bar settles on, and no canvas read back as it is painted; the frame of each event says what '
    + 'it painted (`--canary`: a few paints a frame; the stale room; one set of pieces kept; a canvas read back)',
  help: 'the bottom bar as drawn after it is shown anew (src/ui/bottomBar.ts, src/ui/barSculptArt.ts): the strip '
    + 'along the foot of the window read each frame and held to the frame the bar settles on, over the pixels the '
    + 'bar itself draws; a frame still apart from it is a redraw the player sees. The frame of each event and '
    + 'the frames after it say the pictures and pixels painted and the canvases read back (getImageData: a read '
    + 'waits for the GPU process, and none is allowed), then how long each took by the clock of the browser',
  options: {
    canary: {
      kind: 'switch',
      help: 'the paints held to a few a frame, the room of the bag read stale, one set of pieces kept with none made '
        + 'ahead, a canvas read back each frame: each must be caught',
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
