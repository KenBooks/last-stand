// Each attribute a frame wrote to the page written again by itself, the page's styles timed after it alone
// (`lab bagopen`). What a frame's panels pay for the page's styles is one sum for everything the frame wrote; the
// write to cut is the one that costs, and which it is can't be read off the sum: `#hud`'s class cost 0.3 ms and
// seven slots' `draggable` nothing. An attribute is set back to what it was before the event, the styles brought up
// to date, then set to what the event left it, and the styles after that timed: the middle of `TURNS` such turns.
// Every write is put back as it was found, but the game's own observers see each one: step a few frames after.
import { stylesTimed } from './pageStyles';

/** One attribute written again: which, and the page's styles after it alone (ms). */
export interface WriteAgain { what: string; ms: number }

/** One attribute an event wrote: what it was before and what the event left it (null: not there). */
interface Written { element: Element; attribute: string; before: string | null; after: string | null }

/** the turns a write is done again, the middle taken */
const TURNS = 9;
/** ms: a write's styles under this are not named */
const NAMED_FROM = 0.05;

/** An attribute set, or taken off for null. */
function setTo(element: Element, attribute: string, value: string | null): void {
  if (value === null) element.removeAttribute(attribute);
  else element.setAttribute(attribute, value);
}

/** The attributes `records` changed, each once, as they stand now against the first record's old value. */
function writtenBy(records: MutationRecord[]): Written[] {
  const seen = new Map<Element, Set<string>>();
  const written: Written[] = [];
  for (const record of records) {
    const attribute = record.attributeName;
    if (record.type !== 'attributes' || !attribute || !(record.target instanceof Element)) continue;
    const element = record.target;
    const names = seen.get(element) ?? new Set<string>();
    if (names.has(attribute)) continue;
    names.add(attribute);
    seen.set(element, names);
    const after = element.getAttribute(attribute);
    if (after !== record.oldValue) written.push({ element, attribute, before: record.oldValue, after });
  }
  return written;
}

/** A class attribute's change in words: each class it gained (+) and lost (-). */
function classesChanged(write: Written): string {
  const before = new Set((write.before ?? '').split(' ').filter(Boolean));
  const after = new Set((write.after ?? '').split(' ').filter(Boolean));
  const gained = [...after].filter((name) => !before.has(name)).map((name) => `+${name}`);
  const lost = [...before].filter((name) => !after.has(name)).map((name) => `-${name}`);
  return [...gained, ...lost].join(' ');
}

/** A write in words: its element, its attribute, and for a class what changed of it. */
function writeSaid(write: Written, named: (element: Element) => string): string {
  const said = `${named(write.element)} ${write.attribute}`;
  return write.attribute === 'class' ? `${said} (${classesChanged(write)})` : said;
}

/** The page's styles after `writes` are set back and written again (ms), the middle of `TURNS` turns. */
function stylesAfter(writes: Written[]): number {
  const times: number[] = [];
  for (let turn = 0; turn < TURNS; turn++) {
    for (const write of writes) setTo(write.element, write.attribute, write.before);
    stylesTimed();
    for (const write of writes) setTo(write.element, write.attribute, write.after);
    times.push(stylesTimed());
  }
  times.sort((one, other) => one - other);
  return times[times.length >> 1];
}

/**
 * Each attribute `records` changed (observed with `attributeOldValue`) written again by itself, the costliest
 * first, and last all of them together (`what`: `together`). `named` says an element in words.
 */
export function writesAgain(records: MutationRecord[], named: (element: Element) => string): WriteAgain[] {
  const written = writtenBy(records);
  const each = written.map((write) => ({
    what: writeSaid(write, named),
    ms: stylesAfter([write]),
  }));
  each.sort((one, other) => other.ms - one.ms);
  return [...each, { what: 'together', ms: stylesAfter(written) }];
}

/** `again` in words: each write whose styles took `NAMED_FROM` or more, and all of them together. */
export function againSaid(again: WriteAgain[]): string {
  const together = again.find((write) => write.what === 'together');
  const costly = again.filter((write) => write.what !== 'together' && write.ms >= NAMED_FROM);
  const named = costly.map((write) => `${write.what} ${write.ms.toFixed(1)} ms`);
  const rest = again.length - 1 - costly.length;
  return `${named.join(', ') || 'none that costs'}${rest > 0 ? `, ${rest} more at nothing` : ''}; `
    + `all ${again.length - 1} together ${(together?.ms ?? 0).toFixed(1)} ms`;
}
