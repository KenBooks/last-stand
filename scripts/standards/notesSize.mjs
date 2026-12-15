// The agents' notes under 60k characters (the root AGENTS.md: every agent's session loads the root's whole and each
// on the way down to the file it reads): every AGENTS.md and every note of `docs/agents/` and the lab's. A note
// over it today may stay as it is or shrink, never grow, until its largest area is moved out.

/** the most characters a note may hold */
export const MOST = 60_000;

/** Whether `file` is a note held to the limit. */
export function isNote(file) {
  if (file.endsWith('/AGENTS.md') || file === 'AGENTS.md') return true;
  if (/^docs\/agents\/[^/]+\.md$/.test(file)) return !file.endsWith('CLAUDE.md');
  return /^tools\/lab\/(WORKINGS|WRITING)\.md$/.test(file);
}

/** A note's problem, or null: `size` its characters now, `before` on the base (null where it's new). */
export function sizeProblem(size, before) {
  if (size <= MOST) return null;
  if (before === null || before <= MOST) {
    return `${size} characters, over ${MOST}: move its largest area into a subdirectory's AGENTS.md or a note of ` +
      'its own, with a line saying when to read it';
  }
  if (size > before) {
    return `${size} characters, up from ${before}, over ${MOST}: a note over the limit may only shrink (move an ` +
      'area out before adding to it)';
  }
  return null;
}
