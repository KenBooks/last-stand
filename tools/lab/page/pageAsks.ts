// What a frame asks the page for, counted and timed (`lab bagopen`): its calls of `checkVisibility` and
// `getComputedStyle`, each of which has the browser bring the page's styles up to date first. The first one after a
// write to the page (a class, an attribute) pays for that write's whole style recalculation, whoever asks; the ones
// after it cost a few microseconds. So the time here is the page's styles inside the frame, which no part of the
// frame names (it falls in whichever panel's tick asked first), and the count says how many asked. A frame that
// writes to the page between two asks pays twice: each ask that paid is named by the game's function that asked.

/** A frame's asks: how many, what they took by the browser's clock (ms), and those that paid for a recalculation
 *  (`PAID_MS` or more), each by who asked and what it took. */
export interface PageAsks { asks: number; askMs: number; paid: PaidAsk[] }

/** An ask that paid for a recalculation: the game's function that asked, and its time (ms). */
export interface PaidAsk { asker: string; ms: number }

/** No asks. */
export const noAsks = (): PageAsks => ({ asks: 0, askMs: 0, paid: [] });

/** an ask this long paid for a recalculation (ms): one that found the styles up to date takes a hundredth of it */
const PAID_MS = 0.05;

const realNow = (): number => window.__labClock.realNow();

/** The game's function that asked, off a stack made inside the lab's wrapper: the first frame that is neither the
 *  wrapper's nor this module's, as `name (file:line)`. */
function askerOf(stack: string): string {
  const lines = stack.split('\n').slice(1);
  const own = lines.findIndex((line) => !line.includes('pageAsks.ts'));
  const line = lines[own] ?? '';
  const named = /at (?:async )?(\S+) \(.*\/([^/?]+)(?:\?[^:]*)?:(\d+):\d+\)/.exec(line);
  if (named) return `${named[1]} (${named[2]}:${named[3]})`;
  const bare = /at .*\/([^/?]+)(?:\?[^:]*)?:(\d+):\d+/.exec(line);
  return bare ? `${bare[1]}:${bare[2]}` : 'unknown';
}

/** `took` counted into `counted`, named by its asker if it paid for a recalculation. */
function count(counted: PageAsks, took: number): void {
  counted.asks++;
  counted.askMs += took;
  if (took >= PAID_MS) counted.paid.push({ asker: askerOf(new Error().stack ?? ''), ms: took });
}

/** What `run` asked the page for: `checkVisibility` and `getComputedStyle` counted and timed while it runs, and put
 *  back. A computed style is made as its first property is read, so one is read here as it's asked for (its
 *  `display`): the recalculation is paid in the ask, where it's timed, in place of the caller's first read. */
export async function asksIn(run: () => Promise<void>): Promise<PageAsks> {
  const counted = noAsks();
  const shows = Element.prototype.checkVisibility;
  const styleOf = window.getComputedStyle;
  Element.prototype.checkVisibility = function countedShows(
    this: Element,
    ...asked: Parameters<typeof shows>
  ): boolean {
    const began = realNow();
    const shown = shows.apply(this, asked);
    count(counted, realNow() - began);
    return shown;
  };
  window.getComputedStyle = function countedStyle(...asked: Parameters<typeof styleOf>): CSSStyleDeclaration {
    const began = realNow();
    const style = styleOf.apply(window, asked);
    void style.display;
    count(counted, realNow() - began);
    return style;
  };
  try {
    await run();
  } finally {
    Element.prototype.checkVisibility = shows;
    window.getComputedStyle = styleOf;
  }
  return counted;
}

/** `asks`' paying asks in words: each asker and its time, the longest first. */
export function paidSaid(asks: PageAsks): string {
  const rows = [...asks.paid].sort((one, other) => other.ms - one.ms);
  return rows.map((row) => `${row.asker} ${row.ms.toFixed(1)} ms`).join(', ') || 'none';
}
