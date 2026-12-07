// What sent the engine the kit's changes while it was watched, by the game's code that asked: each of `Panel`'s
// writes (a style, a look, a text, a picture, a move) that sent one is counted under its method, the fields it
// changed and the three calls before it on the stack. `lab resize --drag --senders` named the bottom bar's metalwork
// made again at every size of a run's drag this way (#1236), where the frames' times and the count alone said only
// that something sent some 98 changes a frame.
import { kitSent } from '../../../src/ui/kit/kitCounts';
import { Panel } from '../../../src/ui/kit/panel';

/** the writes of a panel's that may send the engine a change */
const WRITES = ['style', 'look', 'say', 'sayRuns', 'picture', 'moveBefore'] as const;

/** the calls of the stack kept to name a sender, after the write's own and this module's */
const CALLERS = 3;

/** A write as the prototype has it. */
type Write = (this: Panel, ...args: unknown[]) => unknown;

/** The fields of `given` (a style or a look) that differ from `now`, as the panel compares them. */
function fieldsChanged(now: unknown, given: unknown): string {
  if (!now || !given || typeof now !== 'object' || typeof given !== 'object') return '';
  const before = now as Record<string, unknown>;
  const names = Object.entries(given as Record<string, unknown>)
    .filter(([name, value]) => JSON.stringify(before[name]) !== JSON.stringify(value))
    .map(([name]) => name);
  return names.join(',');
}

/** The game's calls that made a write, from a stack read inside it: the file and line of each, nearest first. */
function callersOf(stack: string): string {
  const calls = stack.split('\n').slice(3, 3 + CALLERS);
  const named = calls.map((call) => call.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\/src\//, '')
    .replace(/\?[^:)]*/, ''));
  return named.join(' < ');
}

/** The kit's sends counted by who asked, from `watch` till `stop`. */
export class KitSenders {
  private readonly counts = new Map<string, number>();
  private readonly owns = new Map<string, Write>();

  /** Counting begins: each write of `Panel`'s wrapped. */
  watch(): void {
    const prototype = Panel.prototype as unknown as Record<string, Write>;
    for (const name of WRITES) {
      const own = prototype[name];
      this.owns.set(name, own);
      const counts = this.counts;
      prototype[name] = function (this: Panel, ...args: unknown[]): unknown {
        const before = kitSent();
        const panel = this as unknown as { styleNow?: unknown; lookNow?: unknown };
        const now = name === 'style' ? panel.styleNow : name === 'look' ? panel.lookNow : undefined;
        const fields = fieldsChanged(now, args[0]);
        const result = own.apply(this, args);
        if (kitSent() > before) {
          const key = `${name}(${fields}) from ${callersOf(new Error().stack ?? '')}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return result;
      };
    }
  }

  /** Counting ends: the writes put back. */
  stop(): void {
    const prototype = Panel.prototype as unknown as Record<string, Write>;
    for (const [name, own] of this.owns) prototype[name] = own;
    this.owns.clear();
  }

  /** The `most` senders, each its sends a frame over `frames`, the most first. */
  lines(frames: number, most: number): string[] {
    const sorted = [...this.counts].sort((one, other) => other[1] - one[1]).slice(0, most);
    return sorted.map(([sender, sends]) => `${(sends / Math.max(1, frames)).toFixed(1)} a frame: ${sender}`);
  }
}
