// `npm run lab -- resize`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab resize`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'what the window\'s change of size costs, as going full screen on a phone changes it (two steps and '
    + 'full): the drawing buffer set once a side at most and fitted to the window in the frame after, the frame\'s '
    + 'box, blood mask, photo crop and a turn to portrait (`--canary` sets the buffer twice, and leaves it unfitted). '
    + '`--hud` watches the HUD frame by frame through a fullscreen exit and a window restore: no frame with a text '
    + 'or a picture unpainted, the new pieces of the bottom bar shown in one frame, and made before the lobby first '
    + 'showed (`--hud --canary` paints a few texts a frame and shows each piece as it comes). '
    + '`--drag` drags the window by its corner, a new size every frame, in the village and in a run: each '
    + 'frame\'s work by its parts against the still frames before it, the label atlas never emptied, and the '
    + 'last size sharp once it has stood (`--drag --canary` empties the atlas at each new scale, keeps every '
    + 'texture let go and makes the scene\'s targets at every size)',
  help: 'the window resized into full screen as the S25\'s was (trace 476Y-88D5: its resize handler 247 ms, '
    + '`fitViewport` in src/core/renderer.ts), checking the canvas\'s drawing buffer set once a side and fitted to '
    + 'the window after each, the frame\'s box, blood mask, photo crop and rotation',
  options: {
    hud: {
      kind: 'switch',
      help: 'watch the HUD frame by frame after fullscreen exit and window restore: whole in every frame',
    },
    drag: {
      kind: 'switch',
      help: 'drag the window by its corner, a size a frame: a dragged frame held to the still frames before it',
    },
    frames: {
      kind: 'switch',
      help: 'with `--drag`, each dragged frame in a line: its size, its parts, the HUD\'s scale, the atlas, the bar',
    },
    senders: {
      kind: 'switch',
      help: 'with `--drag`, name what sent the kit\'s changes through each drag, by the calls that asked',
    },
    parts: {
      kind: 'switch',
      help: 'with `--drag`, the GPU\'s frame by its parts as the engine times them, still and at each of the '
        + 'HUD\'s scales',
    },
    hand: {
      kind: 'switch',
      help: 'with `--drag`, the owner\'s own drag played at its pace, its pauses kept (trace D3DV-CHAR): the HUD\'s '
        + 'frames drawn at their window\'s own scales, at most 2 over 50 ms till the next came or their GPU was done',
    },
    film: {
      kind: 'switch',
      help: 'with `--drag`, a small picture of each dragged frame, in the sheet',
    },
    bag: {
      kind: 'switch',
      help: 'with `--drag`, the village dragged with the inventory open: its first row 5 cells in every frame',
    },
    rounds: {
      kind: 'number',
      help: 'times the window goes into full screen (default 5)',
    },
    canary: {
      kind: 'switch',
      help: 'size the canvas to the window on every resize (before #787), which must be caught; with `--hud`, the '
        + 'paints held to a few a frame and each piece of the bottom bar shown as it comes; with `--drag`, the '
        + 'atlas emptied at each new scale, the textures let go kept and the scene\'s targets made at every size '
        + '(with `--hand`, the scales fitted only once the size has stood)',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('resize', {
      rounds: Number(options.rounds ?? 5),
      canary: Boolean(options.canary),
      hud: Boolean(options.hud),
      drag: Boolean(options.drag),
      senders: Boolean(options.senders),
      frames: Boolean(options.frames),
      parts: Boolean(options.parts),
      hand: Boolean(options.hand),
      film: Boolean(options.film),
      bag: Boolean(options.bag),
      tune: options.tune === undefined ? undefined : tunesFrom(options.tune),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('resize'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
