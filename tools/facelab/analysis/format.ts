// Facelab's analysis: numbers written into its reports as the Python stages wrote them (their f-strings' specs:
// `+6.3f`, `5.1f`, `4.0f`, `.2f`; a name padded as `28s`), so a report reads as it did.

/**
 * A number as a Python format spec writes it: an optional `+` (a sign always), a width (padded on the left), and
 * `.N` decimals with `f`, or `d` for a whole number. NaN writes `nan`, as Python's.
 */
export function py(value: number, spec: string): string {
  const match = /^(\+)?(\d+)?(?:\.(\d+))?([fd])$/.exec(spec);
  if (!match) throw new Error(`format: unknown spec ${spec}`);
  const [, plus, width, decimals, kind] = match;
  let text: string;
  if (!Number.isFinite(value)) text = Number.isNaN(value) ? 'nan' : value > 0 ? 'inf' : '-inf';
  else text = kind === 'd' ? String(Math.round(value)) : value.toFixed(decimals === undefined ? 6 : +decimals);
  // (a negative zero rounds to "-0.0" in Python too; a positive value gets its "+")
  if (plus && !text.startsWith('-') && text !== 'nan') text = `+${text}`;
  return width ? text.padStart(+width) : text;
}

/** Text padded on the right to `width` (Python's `{name:28s}`). */
export function left(text: string, width: number): string {
  return text.padEnd(width);
}

/** Text padded on the left to `width` (Python's `{name:>17s}`). */
export function right(text: string, width: number): string {
  return text.padStart(width);
}

/** A report's lines, gathered as a stage writes them. */
export class Report {
  readonly lines: string[] = [];

  /** a line (or several) added */
  add(...lines: string[]): this {
    this.lines.push(...lines);
    return this;
  }

  /** the lines as one text, a newline between each */
  text(): string {
    return this.lines.join('\n');
  }
}
