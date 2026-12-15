// The standards' rules (`scripts/standards/`) on planted faults: each must name what breaks it and pass what keeps it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assetProblem, isBinary } from '../standards/assets.mjs';
import { deadPaths, pathsIn, treeOf } from '../standards/notePaths.mjs';
import { isNote, MOST, sizeProblem } from '../standards/notesSize.mjs';
import { readsShaders, reversedSmoothsteps, templateLiterals } from '../standards/shaders.mjs';
import { entriesOf, lineProblems, playerSees, prProblems } from '../standards/whatsNew.mjs';

const lines = (...texts) => texts.map((text, index) => ({ line: index + 1, text }));

test('whats-new: lines in their form and place pass', () => {
  const text = "export const WHATS_NEW = [\n  '2026-12-05 999 Swap gear into a full bag',\n" +
    "  '2026-12-05 1168 Hover Hollis\\'s circlet to see it',\n  '2026-12-06 1001 Pause > Performance: Send',\n];";
  const entries = entriesOf(text);
  assert.deepEqual(entries.map((entry) => entry.line), [2, 3, 4]);
  assert.equal(entries[1].text, "2026-12-05 1168 Hover Hollis's circlet to see it");
  assert.deepEqual(lineProblems(entries), []);
});

test('whats-new: a line out of form, too long, marked up or out of place is named', () => {
  const found = lineProblems(lines(
    '2026-12-05 1200 Fine',
    'Fixed the village slowing to a crawl',
    '2026-02-30 1201 A day that is none',
    `2026-12-06 1202 ${'x'.repeat(73)}`,
    '2026-12-06 1203 See **the** [guide](https://x)',
    '2026-12-06 999 A number before the last one on its day',
    '2026-12-04 1204 A day before the last one',
  )).map((problem) => `${problem.line}: ${problem.message}`);
  assert.equal(found.length, 6);
  assert.match(found[0], /^2: .* isn't 'YYYY-MM-DD/);
  assert.match(found[1], /^3: 2026-02-30 isn't a day/);
  assert.match(found[2], /^4: #1202's words are 73 characters, 72 at most/);
  assert.match(found[3], /^5: #1203's words hold markup/);
  assert.match(found[4], /^6: #999 .* comes after #1203/);
  assert.match(found[5], /^7: #1204 .* comes after #999/);
});

test('whats-new: a PR a player can see adds its own line, or carries no-news', () => {
  const changed = ['src/ui/floaters.ts', 'src/data/whatsNew.ts'];
  assert.match(prProblems({ pr: 1428, labels: [], changed, added: [] }).join(), /adds no line for #1428/);
  assert.deepEqual(prProblems({ pr: 1428, labels: ['no-news'], changed, added: [] }), []);
  assert.deepEqual(prProblems({ pr: 1428, labels: [], changed, added: ['2026-12-14 1428 Simpler text'] }), []);
});

test('whats-new: tools, docs, dev mode and tests need no line', () => {
  const changed = ['tools/music/check.ts', 'docs/agents/fire.md', 'src/dev/panel.ts', 'src/loot/bag.test.ts',
    'src/ui/AGENTS.md', '.github/workflows/pr-checks.yml'];
  assert.deepEqual(changed.filter(playerSees), []);
  assert.deepEqual(prProblems({ pr: 1456, labels: [], changed, added: [] }), []);
});

test('whats-new: others\' lines only in a PR that changes nothing else a player sees', () => {
  const added = ['2026-12-13 1404 The Greathelm opens at eye level'];
  const withCode = ['src/ui/hud.ts', 'src/data/whatsNew.ts'];
  assert.match(prProblems({ pr: 1500, labels: ['no-news'], changed: withCode, added }).join(), /lines for #1404/);
  const catchUp = ['src/data/whatsNew.ts', 'README.md', 'docs/screenshots/forest.jpg'];
  assert.deepEqual(prProblems({ pr: 1421, labels: [], changed: catchUp, added }), []);
});

test('shaders: a reversed smoothstep in a shader\'s template is named, on its line', () => {
  const source = "const a = smoothstep(1, 0, x);\nconst wgsl = /* wgsl */ `\n  let w = 1.0 - smoothstep(0.0, 0.75, y);\n" +
    "  // smoothstep(2.0, 1.0, z) in a comment\n  let f = smoothstep(0.75, 0.0, p.y);\n  ${part(`smoothstep(.5, .5, t)`)}\n`;";
  const found = reversedSmoothsteps('src/engine/looks/x.ts', source);
  assert.deepEqual(found.map((problem) => problem.line), [5, 6]);
  assert.match(found[0].message, /write 1\.0 - smoothstep\(0\.0, 0\.75/);
});

test('shaders: a .wgsl file is read whole; built and test files aren\'t read', () => {
  assert.equal(reversedSmoothsteps('src/engine/x.wgsl', 'let a = smoothstep(1.0, 0.5f, b);').length, 1);
  assert.equal(readsShaders('src/engine/pkg/bulwark.js'), false);
  assert.equal(readsShaders('src/engine/api/math/maths.test.ts'), false);
  assert.equal(readsShaders('src/engine/looks/swarm.ts'), true);
});

test('shaders: template literals are found past strings, comments and nested expressions', () => {
  const parts = templateLiterals("const q = '`'; // `\nconst t = `a${f({ b: `c` })}d`;").map((part) => part.text);
  assert.deepEqual(parts, ['a', 'c', 'd']);
});

test('note-paths: paths in backticks are read; patterns, placeholders, Bulwark\'s and built files aren\'t', () => {
  const text = [
    'See `src/game/run.ts:42`, `game/run.ts`, and `models/head.ts`.',
    'Not paths: `npm run lab`, `a.b`, `foes/<foe>.ts`, `src/*.ts`, `gpu/draw.rs`, `dist/sw.js`, `out/check/x.json`.',
  ].join('\n');
  assert.deepEqual(pathsIn(text).map((found) => `${found.line} ${found.path}`),
    ['1 src/game/run.ts', '1 game/run.ts', '1 models/head.ts']);
});

test('note-paths: a path is read from the root, the note\'s folder, src, or as a tail of one', () => {
  const tree = treeOf(['src/game/run.ts', 'src/entities/models/head.ts', 'src/ui/AGENTS.md', 'src/ui/kit/press.ts']);
  const text = '`src/game/run.ts` `game/run.ts` `kit/press.ts` `models/head.ts` `src/ui/kit/`';
  assert.deepEqual(deadPaths({ note: 'src/ui/AGENTS.md', text, tree, baseText: text, baseTree: tree }), []);
});

test('note-paths: a path that died in this tree, or is new and names nothing, fails; old history may stay', () => {
  const baseTree = treeOf(['src/ui/AGENTS.md', 'src/ui/menu.ts', 'src/ui/kit/press.ts']);
  const tree = treeOf(['src/ui/AGENTS.md', 'src/ui/kit/press.ts']);
  const baseText = 'The menu: `ui/menu.ts`. Once `server/previews/` (in git\'s history).';
  const text = `${baseText}\nNew: \`ui/merchant.ts\`.`;
  const found = deadPaths({ note: 'src/ui/AGENTS.md', text, tree, baseText, baseTree });
  assert.deepEqual(found.map((dead) => dead.line), [1, 2]);
  assert.match(found[0].message, /`ui\/menu\.ts` names no file/);
  assert.match(found[1].message, /`ui\/merchant\.ts`/);
});

test('notes-size: a note may cross the limit never, and grow past it never', () => {
  assert.equal(sizeProblem(MOST, null), null);
  assert.match(sizeProblem(MOST + 1, MOST), /over 60000: move its largest area/);
  assert.match(sizeProblem(MOST + 1, null), /over 60000/);
  assert.match(sizeProblem(90_000, 89_000), /up from 89000/);
  assert.equal(sizeProblem(90_000, 90_000), null);
  assert.equal(sizeProblem(88_000, 90_000), null);
});

test('notes-size: AGENTS.md files and the notes are held, other Markdown isn\'t', () => {
  assert.ok(['AGENTS.md', 'src/ui/AGENTS.md', 'docs/agents/heroes.md', 'tools/lab/WORKINGS.md'].every(isNote));
  assert.ok(!['README.md', 'docs/agents/CLAUDE.md', 'tools/lab/COMMANDS.md', 'src/ui/CLAUDE.md'].some(isNote));
});

test('assets: Trials recordings are limited to the named effects and dialogue', () => {
  assert.equal(assetProblem('src/audio/sounds/hollis-strings.mp3', 300 * 1024), null);
  assert.match(assetProblem('src/audio/sounds/cave-suck-in.mp3', 129 * 1024), /over 128 KB/);
  assert.match(assetProblem('src/audio/sfx/sfx-moonleap-float.mp3', 21 * 1024), /over 20 KB/);
  assert.match(assetProblem('src/audio/sounds/other.mp3', 1000), /where none may be/);
});

test('assets: villager recordings are individual MP3 lines of at most 100 KB', () => {
  assert.equal(assetProblem('src/audio/hollis/check.mp3', 100 * 1024), null);
  assert.match(assetProblem('src/audio/odo/self.mp3', 100 * 1024 + 1), /over 100 KB/);
  assert.match(assetProblem('src/audio/bertram/self.wav', 1000), /where none may be/);
});

test('assets: a binary file outside the allowed folders, or over its folder\'s size, is named', () => {
  assert.ok(isBinary(Buffer.from([0x52, 0x49, 0x00, 0x46])));
  assert.ok(!isBinary(Buffer.from('<svg></svg>')));
  assert.match(assetProblem('src/ui/hud.png', 1000), /a binary file where none may be/);
  assert.match(assetProblem('src/ui/gear-bard.png', 1000), /where none may be/);
  assert.match(assetProblem('src/ui/skillArt/nova.webp', 70 * 1024), /70 KB, over 64 KB/);
  assert.equal(assetProblem('src/ui/skillArt/nova.webp', 40 * 1024), null);
  assert.equal(assetProblem('src/ui/gear-mage.webp', 230 * 1024), null);
  assert.equal(assetProblem('src/engine/pkg/bulwark_bg.wasm', 4e6), null);
});
