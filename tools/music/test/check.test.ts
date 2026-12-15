// The music's gate (`check.ts`) on a copy of a shipped track: the copy as it is passes, and each rule catches a fault
// planted against it (its canary), named by the file and the rule.
import assert from 'node:assert/strict';
import { appendFileSync, copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { TRACKS } from '../../../src/data/music.ts';
import { checkFiles, checkPieces, type Finding, type MusicTree, type Rule } from '../check.ts';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ID = 'shadowed-dusk';
const ROOT = join(REPO, 'tools', 'music', 'out', `check-test-${process.pid}`);
const MUSIC = join(ROOT, 'src', 'audio', 'music');
const TRACK = join(MUSIC, ID);
const README = join(ROOT, 'tools', 'music', 'README.md');
const LAB = join(ROOT, 'tools', 'lab', 'node', 'commands', 'musicstream.mjs');
const LOOP = TRACKS[ID].loop;

/** The README's row for the track, its loop as `loop` says. */
function readmeRow(loop: readonly number[]): string {
  return `| \`${ID}.mp3\` | Shadowed Forest Dusk | the crypt's lobby | \`--from 26 --to 73.27\` | ` +
    `${loop[0]} to ${loop[1]} |\n`;
}

/** A tree of the one track, copied from the repository's, its README row and its lab choice written for it alone. */
function freshTree(): MusicTree {
  rmSync(ROOT, { recursive: true, force: true });
  mkdirSync(TRACK, { recursive: true });
  copyFileSync(join(REPO, 'src/audio/music', `${ID}.mp3`), join(MUSIC, `${ID}.mp3`));
  copyFileSync(join(REPO, 'src/audio/music/AGENTS.md'), join(MUSIC, 'AGENTS.md'));
  cpSync(join(REPO, 'src/audio/music', ID), TRACK, { recursive: true });
  mkdirSync(dirname(README), { recursive: true });
  writeFileSync(README, `| Track | Piece | Plays | Made with | Loop in the track (s) |\n${readmeRow(LOOP)}`);
  mkdirSync(dirname(LAB), { recursive: true });
  writeFileSync(LAB, `choices: ['${ID}'],\n`);
  return { root: ROOT, tracks: { [ID]: { loop: [LOOP[0], LOOP[1]] } } };
}

let tree: MusicTree;
beforeEach(() => {
  tree = freshTree();
});
after(() => rmSync(ROOT, { recursive: true, force: true }));

/** The findings of `rule`, each said as its file and message. */
function broken(rule: Rule, findings: Finding[] = checkFiles(tree)): string[] {
  return findings.filter((found) => found.rule === rule).map((found) => `${found.file}: ${found.message}`);
}

function chunk(index: number): string {
  return join(TRACK, `${ID}.${String(index).padStart(2, '0')}.webm`);
}

function manifest(): { rate: number; loop: number[]; chunks: number[][] } {
  return JSON.parse(readFileSync(join(TRACK, 'chunks.json'), 'utf8'));
}

function writeManifest(changed: object): void {
  writeFileSync(join(TRACK, 'chunks.json'), JSON.stringify(changed));
}

/** `file`'s first `from` replaced by `to`, as bytes (the same length). */
function patch(file: string, from: string, to: string): void {
  const bytes = readFileSync(file);
  const at = bytes.indexOf(from, 0, 'latin1');
  assert.ok(at >= 0, `${from} in ${file}`);
  bytes.write(to, at, 'latin1');
  writeFileSync(file, bytes);
}

test('a shipped track as it is breaks no rule', () => {
  assert.deepEqual(checkFiles(tree), []);
});

test('a cue requires an empty loop and the full duration of its MP3', () => {
  const id = 'ruins-awakening';
  tree.tracks[id] = { ...TRACKS[id], loop: [...TRACKS[id].loop] };
  for (const name of [id, id + '.mp3']) {
    cpSync(join(REPO, 'src/audio/music', name), join(MUSIC, name), { recursive: true });
  }
  const end = TRACKS[id].loop[1];
  appendFileSync(README, '| \`ruins-awakening.mp3\` | scene | ' + end + ' to ' + end + ' |\n');
  writeFileSync(LAB, "choices: ['shadowed-dusk', 'ruins-awakening']");
  assert.deepEqual(checkFiles(tree), []);
  delete tree.tracks[id].once;
  assert.match(broken('loop').join(), /empty terminal loop/);
  tree.tracks[id].once = true;
  tree.tracks[id].loop[1] += 0.01;
  assert.match(broken('mp3-length').join(), /ruins-awakening/);
});

test('film cues need contiguous spans, a terminal empty loop and a matching MP3', () => {
  const id = 'hollis-voice';
  tree.cues = [id];
  assert.equal(broken('tracks').length, 2);
  for (const name of [id, id + '.mp3']) {
    cpSync(join(REPO, 'src/audio/music', name), join(MUSIC, name), { recursive: true });
  }
  assert.deepEqual(checkFiles(tree), []);
  const file = join(MUSIC, id, 'chunks.json');
  const cue = JSON.parse(readFileSync(file, 'utf8'));
  cue.chunks[1][0]++;
  writeFileSync(file, JSON.stringify(cue));
  assert.match(broken('layout').join(), /cuts/);
  cue.chunks[1][0]--;
  cue.loop[0] = 0;
  writeFileSync(file, JSON.stringify(cue));
  assert.match(broken('layout').join(), /empty loop/);
  copyFileSync(join(MUSIC, ID + '.mp3'), join(MUSIC, id + '.mp3'));
  assert.match(broken('mp3-length').join(), /duration/);
});

test('tracks: a missing MP3 or chunks.json is named', () => {
  rmSync(join(MUSIC, `${ID}.mp3`));
  rmSync(join(TRACK, 'chunks.json'));
  const found = broken('tracks');
  assert.equal(found.length, 2);
  assert.match(found[0], /shadowed-dusk\.mp3: missing/);
  assert.match(found[1], /shadowed-dusk\/chunks\.json: missing/);
});

test('files: a missing chunk, a stray chunk, a piece and an orphan folder are each named', () => {
  rmSync(chunk(5));
  copyFileSync(chunk(1), join(TRACK, `${ID}.99.webm`));
  writeFileSync(join(MUSIC, 'piece.wav'), 'RIFF');
  mkdirSync(join(MUSIC, 'old-track'));
  const found = broken('files').join('\n');
  assert.match(found, /shadowed-dusk\.05\.webm: missing/);
  assert.match(found, /shadowed-dusk\.99\.webm: a file chunks\.json doesn't lay out/);
  assert.match(found, /piece\.wav: a piece/);
  assert.match(found, /old-track\/: a folder of no track/);
});

test('pieces: a committed WAV, FLAC or AIFF anywhere is named', () => {
  const found = checkPieces(['src/a.ts', '.tmp/music-pieces/Dusk.WAV', 'x/y.flac', 'z.aif']);
  assert.deepEqual(found.map((piece) => piece.file), ['.tmp/music-pieces/Dusk.WAV', 'x/y.flac', 'z.aif']);
});

test('layout: a chunk moved off make\'s layout, or a rate not Opus\'s, is caught', () => {
  const moved = manifest();
  moved.chunks[3][1] += 480;
  moved.chunks[4][0] += 480;
  writeManifest(moved);
  assert.match(broken('layout').join(), /chunk 3 is \[.*\], make lays out/);
  writeManifest({ ...manifest(), rate: 44100 });
  assert.match(broken('layout').join(), /its rate is 44100/);
});

test('loop: a TRACKS loop that isn\'t the chunks\' is caught', () => {
  tree.tracks[ID].loop = [LOOP[0] + 0.01, LOOP[1] + 0.01];
  assert.match(broken('loop').join(), /chunks\.json: its loop is .* where TRACKS'/);
});

test('opus: a chunk of another codec, or not WebM, is named', () => {
  patch(chunk(2), 'A_OPUS', 'A_VORB');
  copyFileSync(join(MUSIC, `${ID}.mp3`), chunk(4));
  const found = broken('opus').join('\n');
  assert.match(found, /\.02\.webm: its track is A_VORB, not Opus audio/);
  assert.match(found, /\.04\.webm: not WebM/);
});

test('opus-rate: a chunk coded far over the target is named', () => {
  appendFileSync(chunk(6), Buffer.alloc(40_000));
  assert.match(broken('opus-rate').join(), /\.06\.webm: [\d.]+ kbps, over 80/);
});

test('mp3: a CBR MP3, or a file that isn\'t one, is named', () => {
  patch(join(MUSIC, `${ID}.mp3`), 'Xing', 'Info');
  assert.match(broken('mp3').join(), /shadowed-dusk\.mp3: CBR/);
  copyFileSync(chunk(0), join(MUSIC, `${ID}.mp3`));
  assert.match(broken('mp3').join(), /not an MP3/);
});

test('mp3-rate: an MP3 far over quality 5\'s size is named', () => {
  appendFileSync(join(MUSIC, `${ID}.mp3`), Buffer.alloc(700_000));
  assert.match(broken('mp3-rate').join(), /shadowed-dusk\.mp3: [\d.]+ kbps, not 64 to 160/);
});

test('mp3-length: an MP3 made with another loop than TRACKS\' is caught', () => {
  tree.tracks[ID].loop = [LOOP[0], LOOP[1] + 0.01];
  assert.match(broken('mp3-length').join(), /TRACKS' loop isn't the one this MP3 was made with/);
});

test('docs: a README row with another loop, or none, is named', () => {
  writeFileSync(README, readmeRow([LOOP[0], LOOP[1] + 1]));
  assert.match(broken('docs').join(), /shadowed-dusk's row loops .*, TRACKS/);
  writeFileSync(README, '');
  assert.match(broken('docs').join(), /no row for shadowed-dusk/);
});

test('lab: a track lab musicstream can\'t check is named', () => {
  writeFileSync(LAB, 'choices: [\'crypt-motif\'],\n');
  assert.match(broken('lab').join(), /leave out shadowed-dusk/);
});
