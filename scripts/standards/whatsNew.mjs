// What's new (src/data/whatsNew.ts, the root AGENTS.md's Workflow): every line in its form and its place, and a PR a
// player can see adding its own. A PR that changes the game and needs no line says so with the `no-news` label.

/** where the lines are */
export const WHATS_NEW = 'src/data/whatsNew.ts';
/** the label a PR a player can't see carries instead of a line */
export const NO_NEWS = 'no-news';
/** "about 70 characters at most": the text after the day and the number */
const MOST_CHARS = 72;
const LINE = /^(\d{4})-(\d{2})-(\d{2}) (\d+) (.+)$/;
/** markdown, a tag or a link (a `>` between words is a menu's path, "Pause > Performance") */
const MARKUP = /`|\*\*|\]\(|<\/?[a-z]|https?:/i;

/** The array's entries, each its line (from 1) and its text, `\'` read as `'`. */
export function entriesOf(text) {
  const entries = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const quoted = /^\s*'((?:[^'\\]|\\.)*)',?\s*$/.exec(line);
    if (quoted) entries.push({ line: index + 1, text: quoted[1].replace(/\\(.)/g, '$1') });
  });
  return entries;
}

/** An entry read as its day, its PR and its words, or null when it isn't in the form. */
export function parseEntry(text) {
  const parts = LINE.exec(text);
  if (!parts) return null;
  const [, year, month, day, pr, words] = parts;
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  const real = date.getUTCFullYear() === Number(year) && date.getUTCMonth() + 1 === Number(month) &&
    date.getUTCDate() === Number(day);
  return { day: `${year}-${month}-${day}`, pr: Number(pr), words, real };
}

/** Every line out of its form or its place, as `{ line, message }`. */
export function lineProblems(entries) {
  const problems = [];
  let before = null;
  for (const entry of entries) {
    const parsed = parseEntry(entry.text);
    const say = (message) => problems.push({ line: entry.line, message });
    if (!parsed) {
      say(`'${entry.text}' isn't 'YYYY-MM-DD <PR> <what the player now sees>'`);
      continue;
    }
    if (!parsed.real) {
      say(`${parsed.day} isn't a day`);
      continue;
    }
    if (parsed.words.length > MOST_CHARS) {
      say(`#${parsed.pr}'s words are ${parsed.words.length} characters, ${MOST_CHARS} at most`);
    }
    if (MARKUP.test(parsed.words)) say(`#${parsed.pr}'s words hold markup or a link: plain words alone`);
    const outOfPlace = before && (parsed.day < before.day || (parsed.day === before.day && parsed.pr < before.pr));
    if (outOfPlace) say(`#${parsed.pr} (${parsed.day}) comes after #${before.pr} (${before.day}): by day, then number`);
    before = parsed;
  }
  return problems;
}

/** Whether a changed file is one a player may see (the game's code, its page and what it serves). */
export function playerSees(file) {
  if (file === WHATS_NEW) return false;
  if (/\.md$|\.test\.ts$/.test(file)) return false;
  if (/^src\/(dev|headless)\//.test(file)) return false;
  return file.startsWith('src/') || file.startsWith('public/') || file === 'index.html';
}

/** A PR's lines against what it changes: `{ pr, labels, changed, added }`, `added` the texts of the lines it adds.
 *  Each problem is a message. */
export function prProblems({ pr, labels, changed, added }) {
  const problems = [];
  const ownLines = added.map(parseEntry).filter((parsed) => parsed && parsed.pr === pr);
  const others = added.map(parseEntry).filter((parsed) => parsed && parsed.pr !== pr);
  const seen = changed.filter(playerSees);
  // (a PR that changes nothing a player sees may catch up on others' lines: #1421 added ten beside its screenshots)
  if (others.length && seen.length) {
    const named = others.map((parsed) => `#${parsed.pr}`).join(', ');
    problems.push(`it adds lines for ${named}: a PR adds its own line (#${pr}); others' go in a PR that changes ` +
      'nothing else a player sees');
  }
  if (seen.length && ownLines.length === 0 && !labels.includes(NO_NEWS)) {
    problems.push(`it changes what a player may see (${seen.slice(0, 3).join(', ')}${seen.length > 3 ? '...' : ''}) ` +
      `and adds no line for #${pr}: add one, or the label '${NO_NEWS}' if no player can tell the difference`);
  }
  return problems;
}
