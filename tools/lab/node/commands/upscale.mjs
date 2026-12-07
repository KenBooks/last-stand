// `npm run lab -- upscale`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

/** the shares of the screen's pixels each way a scene is read at: the levels' under High (`sceneShare` in
 *  src/data/quality.ts: Medium's 75%, Low's and Very low's 50%) and a quarter, Very low's at first */
const SHARES = ['0.75', '0.5', '0.25'];

/** `--close`'s points, two shares of the screen each, or null where they aren't pairs of numbers from 0 to 1. */
function closePoints(list) {
  const shares = list.map(Number);
  const fits = shares.length % 2 === 0 && shares.every((share) => share >= 0 && share <= 1);
  if (!fits) return null;
  const points = [];
  for (let at = 0; at < shares.length; at += 2) points.push([shares[at], shares[at + 1]]);
  return points;
}

/** `lab upscale`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a scene drawn at a share of the screen\'s pixels (a quality level\'s: Medium 75%, Low 50%, Very low '
    + '25%) as it\'s laid onto the screen, the game\'s clock held: by one filtered read a pixel and through '
    + 'the engine\'s held cubic, each against the same moment drawn at every pixel: how much of that frame\'s fine '
    + 'detail it keeps and how far its pixels are from it, each pictured from the pixels read (`--close x,y,...` round '
    + 'points too, enlarged); the cubic must keep more than the filtered read and no more than the whole frame has, '
    + 'and change nothing of a scene drawn at every pixel; where lettering shows (a sign, a board, a page: '
    + '`--letters` needs some, `--room <house>` reads a room\'s) its own pixels are read left as laid and drawn again '
    + 'at the screen\'s pixels, which must win back the detail in the frame\'s own light; `--timed` what it takes of '
    + 'the frame on the GPU, in turns; `--phase` what of each frame changes as the view moves a screen pixel, '
    + 'its shimmer as he walks, which may not pass the filtered read\'s by much; every frame read is counted for '
    + 'dark specks among lit pixels of the ground, a pixel shaded wrong (in full in `commands/upscale.md`)',
  help: 'a scene at a level\'s share laid onto the screen, filtered and cubic, against the frame drawn whole',
  options: {
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the biome (forest by default)',
    },
    view: SETUP_OPTIONS.view,
    at: SETUP_OPTIONS.at,
    hour: { kind: 'number', usage: 'h', help: 'with --village, the hour it\'s lit for' },
    turned: { kind: 'number', usage: 'deg', help: 'the camera turned as the Scene line of a report says' },
    zoom: { kind: 'number', usage: 'z', help: 'with --village, the camera\'s zoom from above (1.7: the furthest out)' },
    village: { kind: 'switch', help: 'in the lobby\'s village instead' },
    room: {
      kind: 'text',
      usage: 'id',
      help: 'with --village, inside a house\'s room (tavern, library, merchant, records...), --at a spot of its '
        + 'floor: its boards, pages and labels',
    },
    letters: {
      kind: 'switch',
      help: 'lettering must show in the view (it is read over its own pixels wherever it shows): none is a problem',
    },
    'canary-letters': {
      kind: 'switch',
      help: 'leave the lettering as the laid frame has it (rust.sharpDrawn 0), which must be caught as no sharper',
    },
    shares: {
      kind: 'list',
      usage: 'a,b',
      choices: SHARES,
      help: 'the shares of the screen\'s pixels each way the scene is drawn at (all three by default)',
    },
    close: {
      kind: 'list',
      usage: 'x,y,...',
      help: 'picture each frame round these points of the screen too (each its share of the width from the left and '
        + 'of the height from the top): a fence, a sign, leaves against the sky',
    },
    phase: {
      kind: 'switch',
      help: 'what of each share\'s frame changes as the view moves a screen pixel at a time too (its shimmer as '
        + 'he walks), in squares of the screen, the worst named and pictured',
    },
    'canary-phase': {
      kind: 'switch',
      help: 'read that with the maps three times as fine (rust.upscaleFiner 3), which must shimmer more',
    },
    'canary-specks': {
      kind: 'switch',
      help: 'shade the grass\'s blades by their coordinates as they reach a pixel (rust.grassHeld 0), whose dark '
        + 'specks must be caught',
    },
    timed: { kind: 'switch', help: 'what the cubic takes of the frame on the GPU too, each way drawn in turns' },
    canary: {
      kind: 'switch',
      help: 'lay the cubic\'s frames by the filtered read (rust.upscale 0), which must be caught as no sharper',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.room !== undefined && !options.village) throw labError('upscale --room: with --village');
    if (options.close !== undefined && closePoints(options.close) === null) {
      throw labError('upscale --close: pairs of shares of the screen, 0 to 1 (0.2,0.15 or 0.2,0.15,0.6,0.4)');
    }
  },
  each(side, options) {
    return side.command('upscale', {
      biome: options.biome ?? 'forest',
      view: options.view ?? 'top',
      at: options.at,
      village: Boolean(options.village),
      room: options.room,
      letters: Boolean(options.letters),
      lettersCanary: Boolean(options['canary-letters']),
      hour: options.hour,
      zoom: options.zoom,
      turned: options.turned,
      shares: (options.shares ?? SHARES).map(Number),
      close: options.close === undefined ? [] : closePoints(options.close),
      phase: Boolean(options.phase),
      phaseCanary: Boolean(options['canary-phase']),
      specksCanary: Boolean(options['canary-specks']),
      timed: Boolean(options.timed),
      canary: Boolean(options.canary),
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('upscale'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
