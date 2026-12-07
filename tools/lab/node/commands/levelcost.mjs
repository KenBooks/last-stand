// `npm run lab -- levelcost`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

/** the rounds of turns when none are asked for */
const ROUNDS = 8;

/** A setting's value as `--with` wrote it: true, false or a number; undefined for anything else. */
function valueOf(text) {
  if (text === 'true') return true;
  if (text === 'false') return false;
  const number = Number(text);
  return text !== '' && Number.isFinite(number) ? number : undefined;
}

/** `--with`'s `name=value` pairs as the settings they set, or null where one isn't a name and a value. */
function settingsFrom(pairs) {
  const settings = {};
  for (const pair of pairs) {
    const [name, text] = pair.split('=');
    const value = valueOf(text ?? '');
    if (!name || value === undefined) return null;
    settings[name] = value;
  }
  return settings;
}

/** `lab levelcost`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'what some of a quality level\'s settings take of the frame on the GPU: the level the page booted at '
    + '(`--boot`) drawn as it is and, in turns within the one page, with those settings set otherwise (`--with '
    + 'sceneShare=1,msaa=0`: its scene at every pixel of the screen, no samples), each frame timed by the engine\'s '
    + 'clock at one held moment and said with what it draws (the scene\'s size, its samples, into a frame of light or '
    + 'straight onto the screen); `--canary` leaves the settings as they are, which must read as the same frame',
  help: 'the booted level\'s frame on the GPU as it is against the level with some settings set otherwise, in turns',
  options: {
    with: {
      kind: 'list',
      usage: 'name=value,...',
      help: 'the level\'s settings set otherwise on the other side (SETTINGS in src/data/quality.ts): '
        + 'sceneShare=1,msaa=0',
    },
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the biome (forest by default)',
    },
    view: SETUP_OPTIONS.view,
    at: SETUP_OPTIONS.at,
    hour: { kind: 'number', usage: 'h', help: 'with --village, the hour it\'s lit for' },
    zoom: { kind: 'number', usage: 'z', help: 'with --village, the camera\'s zoom from above (1.7: the furthest out)' },
    village: { kind: 'switch', help: 'in the lobby\'s village instead' },
    rounds: { kind: 'number', usage: 'n', help: `the rounds of turns, each of 6 renders a side (${ROUNDS})` },
    canary: {
      kind: 'switch',
      help: 'the settings left as they are on the other side too: it must say the two sides drew the same frame',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  audit: ['--with', 'sceneShare=1', '--boot', 'low'],
  check(options) {
    if (!options.with?.length) throw labError('levelcost: --with name=value,... (sceneShare=1,msaa=0)');
    if (settingsFrom(options.with) === null) {
      throw labError('levelcost --with: each a setting and its value, a number or true or false (sceneShare=1)');
    }
  },
  each(side, options) {
    return side.command('levelCost', {
      with: settingsFrom(options.with),
      biome: options.biome ?? 'forest',
      view: options.view ?? 'top',
      at: options.at,
      village: Boolean(options.village),
      hour: options.hour,
      zoom: options.zoom,
      rounds: options.rounds ?? ROUNDS,
      canary: Boolean(options.canary),
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
