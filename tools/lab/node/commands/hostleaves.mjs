// `npm run lab -- hostleaves`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab hostleaves`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the room\'s host leaving: three games in one room against a co-op relay and fight service of the lab\'s '
    + 'own, every step the page\'s own clicks; the host leaves the village, a run its game fought, and a run on the '
    + 'server: the room handed to a guest whose machine runs its fight (a machine five times slower passed over), '
    + 'the other following it, one host\'s badge on every screen, the old host back in by its code in the slot it '
    + 'freed, and each run going on, its fight the new host\'s or still the server\'s. `--canary` hands the room by '
    + 'the order joined and breaks the room up as its host leaves (in full in `commands/hostleaves.md`)',
  help: 'the room\'s host leaving, three games against a relay and a fight service of the lab\'s own: the room '
    + 'handed on in the village, in a run, and in a run on the server (once: npm ci --prefix server/relay)',
  options: {
    canary: {
      kind: 'switch',
      help: 'hand the room by the order joined, and break it up as its host leaves, as it was before',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    // (a relay of the lab's own and the fight service on the server's build, built as the command runs)
    const { runHostLeaves } = await import('../hostLeaves.mjs');
    return runHostLeaves(side, { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
