// The music's gate (`npm run check:music`, run on every PR): every track in `TRACKS` checked to be packaged as
// `make` packages it (src/audio/music/AGENTS.md), by its files and their headers alone, in well under a second. How
// it sounds (the seam, the joins, the level) is judged by ear and by `make`, `seam`, `joins` and `lab
// musicstream`, never here. Each finding names the file and the rule it breaks; `RULES` says each rule in a line.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ChunkManifest, TrackDef } from '../../src/data/music.ts';
import { CHUNK_RATE, CHUNK_SECONDS, chunkName, FADE, heldBy, KBPS, PAD, spans } from './chunks.ts';
import { mp3Samples, readMp3Header, readWebmHeader } from './containers.ts';
import { LEAD } from './track.ts';

/** where the tracks are, from the root */
export const MUSIC_DIR = 'src/audio/music';
/** the files of the folder that aren't tracks */
const NOTES = new Set(['AGENTS.md', 'CLAUDE.md']);
/** how much of the track plays past its loop's end (s): make's tail past the crossfade less the decoder lead */
const TAIL_PAST_LOOP = 1 - LEAD;
const MP3_RATE = 44100;
const MP3_KBPS = { least: 64, most: 160 };
const OPUS_KBPS = { least: 0.75 * KBPS, most: 2 * KBPS, chunkMost: 2.5 * KBPS };
/** how far the MP3's length may be from what its loop says (s) */
const LENGTH_SLACK = 0.002;
/** how far make moves the loop's end to line it up (frames: `LINE_UP` in chunks.ts) */
const LINE_UP = 4;
const PIECE = /\.(wav|flac|aiff?)$/i;
const README = 'tools/music/README.md';
const LAB_STREAM = 'tools/lab/node/commands/musicstream.mjs';

/** Every rule of the standard, in a line each (the music's AGENTS.md says why each is the rule). */
export const RULES = {
  tracks: 'every track in TRACKS or FILM_CUES has its MP3 and its chunks\' folder with chunks.json',
  files: 'src/audio/music holds the tracks\' MP3s, their folders and their chunks alone: no orphan, no stray file',
  pieces: 'no piece (a WAV, FLAC or AIFF) is committed anywhere in the repository',
  layout: `chunks.json is make's layout: Opus's ${CHUNK_RATE} Hz, a pad of ${PAD} s and a fade of ${FADE} s, ` +
    `the intro and the loop each cut into equal chunks of ${CHUNK_SECONDS} s at most, the loop's ends joins`,
  loop: 'chunks.json\'s loop is TRACKS\' loop at the chunks\' rate (its end moved by at most 4 frames)',
  opus: `every chunk is WebM holding one audio track, Opus at ${CHUNK_RATE} Hz, stereo`,
  'opus-rate': `a track's chunks average ${0.75 * KBPS} to ${2 * KBPS} kbps (a ${KBPS} kbps target), ` +
    `none over ${2.5 * KBPS} kbps`,
  mp3: 'the MP3 is MPEG-1 Layer III at 44.1 kHz, stereo, VBR (a Xing tag) with the encoder\'s delay and padding',
  'mp3-rate': `the MP3 averages ${MP3_KBPS.least} to ${MP3_KBPS.most} kbps (LAME's VBR quality 5 is about 110 ` +
    'on this music)',
  'mp3-length': `the MP3 ends within 2 ms of the cue end or ${TAIL_PAST_LOOP} s past the loop: ` +
    'it was made with the loop TRACKS says',
  docs: 'tools/music/README.md\'s table has a row for every track, its loop as TRACKS says, and no other',
  lab: 'lab musicstream\'s --tracks choices name every track, so the browser\'s decoder checks it too',
} as const;

/** A rule's name. */
export type Rule = keyof typeof RULES;

/** A rule broken: where (a path from the repository's root) and how. */
export interface Finding {
  rule: Rule;
  file: string;
  message: string;
}

/** What the gate reads: the repository's root and the tracks its `src/data/music.ts` names. */
export interface MusicTree {
  root: string;
  tracks: Record<string, TrackDef>;
  cues?: readonly string[];
}


/** Every rule that reads files alone, broken anywhere in `tree`. */
export function checkFiles(tree: MusicTree): Finding[] {
  const findings: Finding[] = [];
  findings.push(...checkFolder(tree));
  for (const id of Object.keys(tree.tracks)) findings.push(...checkTrack(tree, id));
  for (const id of tree.cues ?? []) findings.push(...checkTrack(tree, id, true));
  findings.push(...checkReadme(tree), ...checkLab(tree));
  return findings;
}

/** `pieces`: the committed files (`git ls-files`) that are pieces. */
export function checkPieces(committed: string[]): Finding[] {
  return committed.filter((file) => PIECE.test(file)).map((file) => ({
    rule: 'pieces' as const,
    file,
    message: 'a piece is committed: the owner keeps the WAVs, and only what make writes from them is the repo\'s',
  }));
}

/** A track's manifest, read from its folder, or null when it's missing or not JSON. */
export function readManifest(root: string, id: string): ChunkManifest | null {
  const path = join(root, MUSIC_DIR, id, 'chunks.json');
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as ChunkManifest;
  } catch {
    return null;
  }
}

/** `tracks`, `files`: what the folder holds against what the tracks need. */
function checkFolder(tree: MusicTree): Finding[] {
  const findings: Finding[] = [];
  const dir = join(tree.root, MUSIC_DIR);
  const ids = new Set([...Object.keys(tree.tracks), ...(tree.cues ?? [])]);
  for (const id of ids) {
    if (!existsSync(join(dir, `${id}.mp3`))) {
      findings.push(finding('tracks', `${id}.mp3`, 'missing: the whole track, played where Opus can\'t be decoded'));
    }
    if (!existsSync(join(dir, id, 'chunks.json'))) {
      findings.push(finding('tracks', `${id}/chunks.json`, 'missing (or its folder is): the track can\'t stream'));
    }
  }
  for (const name of readdirSync(dir)) {
    if (NOTES.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (!ids.has(name)) findings.push(finding('files', `${name}/`, 'a folder of no track in TRACKS'));
      else findings.push(...checkChunkFiles(tree, name));
      continue;
    }
    const mp3Id = name.endsWith('.mp3') ? name.slice(0, -4) : null;
    if (mp3Id === null || !ids.has(mp3Id)) findings.push(finding('files', name, strayWhy(name)));
  }
  return findings;
}

/** Why a file of the folder that's no track's is there in error. */
function strayWhy(name: string): string {
  if (PIECE.test(name)) return 'a piece: pieces are never committed, only the tracks made from them';
  if (name.endsWith('.mp3')) return 'an MP3 of no track in TRACKS';
  return 'a file that isn\'t a track\'s';
}

/** `files`: a track's folder holds chunks.json and exactly the chunks it lays out. */
function checkChunkFiles(tree: MusicTree, id: string): Finding[] {
  const manifest = readManifest(tree.root, id);
  if (!manifest || !Array.isArray(manifest.chunks)) return [];
  const findings: Finding[] = [];
  const expected = new Set(manifest.chunks.map((_, index) => chunkName(id, index)));
  const present = new Set(readdirSync(join(tree.root, MUSIC_DIR, id)));
  for (const name of expected) {
    if (!present.has(name)) {
      findings.push(finding('files', `${id}/${name}`, 'missing: a track short of a chunk is played from its MP3'));
    }
  }
  for (const name of present) {
    if (name === 'chunks.json' || expected.has(name)) continue;
    findings.push(finding('files', `${id}/${name}`, `a file chunks.json doesn't lay out: ${strayWhy(name)}`));
  }
  return findings;
}

/** Every rule of one track's own files. */
function checkTrack(tree: MusicTree, id: string, cue = false): Finding[] {
  const findings: Finding[] = [];
  const manifest = readManifest(tree.root, id);
  const mp3 = checkMp3(tree, id, manifest, cue);
  findings.push(...mp3);
  if (!manifest) {
    const exists = existsSync(join(tree.root, MUSIC_DIR, id, 'chunks.json'));
    if (exists) findings.push(finding('layout', `${id}/chunks.json`, 'not JSON'));
    return findings;
  }
  const layout = checkLayout(id, manifest, cue);
  findings.push(...layout);
  if (layout.length) return findings;
  if (!cue) findings.push(...checkLoop(tree.tracks[id], id, manifest));
  findings.push(...checkChunks(tree.root, id, manifest, cue));
  return findings;
}

/** `layout`: the manifest as make writes it. */
function checkLayout(id: string, manifest: ChunkManifest, cue: boolean): Finding[] {
  const file = `${id}/chunks.json`;
  const wrong = (message: string) => [finding('layout', file, message)];
  if (manifest.rate !== CHUNK_RATE) return wrong(`its rate is ${manifest.rate}, not Opus's ${CHUNK_RATE}`);
  if (manifest.pad !== Math.round(PAD * CHUNK_RATE)) return wrong(`its pad is ${manifest.pad} frames, not ${PAD} s`);
  if (manifest.fade !== Math.round(FADE * CHUNK_RATE)) {
    return wrong(`its fade is ${manifest.fade} frames, not ${FADE} s`);
  }
  if (!isPair(manifest.loop) || !Array.isArray(manifest.chunks) || !manifest.chunks.every(isPair)) {
    return wrong('its loop and chunks must be [from, to] pairs of frames');
  }
  const [start, end] = manifest.loop;
  if (cue) {
    if (start !== end || end <= 0) return wrong('a film cue must have an empty loop at its end');
    // once() may slide speech joins up to 250 ms either side of the shorter grid to avoid quiet breaths.
    const cuts = manifest.chunks;
    const even = spans(0, end, CHUNK_RATE);
    const speech = spans(0, end, CHUNK_RATE, CHUNK_SECONDS - 0.5);
    const grid = even.length === cuts.length ? even : speech;
    const slack = grid === even ? 0 : CHUNK_RATE / 4;
    if (cuts.length !== grid.length || cuts.at(-1)?.[1] !== end || cuts.some(([from, to], i) =>
      from !== (i ? cuts[i - 1][1] : 0) || to <= from || to - from > CHUNK_SECONDS * CHUNK_RATE ||
      Math.abs(from - grid[i][0]) > slack)) return wrong('invalid film cue cuts or duration');
    return [];
  }
  const laid = [...spans(0, start, CHUNK_RATE), ...spans(start, end, CHUNK_RATE)];
  const same = laid.length === manifest.chunks.length &&
    laid.every((span, index) => span[0] === manifest.chunks[index][0] && span[1] === manifest.chunks[index][1]);
  if (same) return [];
  const differs = laid.findIndex((span, index) => String(span) !== String(manifest.chunks[index]));
  const where = differs < 0 ? `it has ${manifest.chunks.length} chunks, make lays out ${laid.length}` :
    `chunk ${differs} is [${manifest.chunks[differs] ?? 'none'}], make lays out [${laid[differs]}]`;
  return wrong(`not make's layout for its loop ${start} to ${end}: ${where}`);
}

function isPair(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every(Number.isInteger) && value[0] <= value[1];
}

/** `loop`: the manifest's loop is the one TRACKS plays. */
function checkLoop(track: TrackDef, id: string, manifest: ChunkManifest): Finding[] {
  const start = Math.round(track.loop[0] * CHUNK_RATE);
  const end = Math.round(track.loop[1] * CHUNK_RATE);
  const [laidStart, laidEnd] = manifest.loop;
  if (!!track.once !== (laidStart === laidEnd)) {
    return [finding('loop', id + '/chunks.json', 'only a one-shot must have an empty terminal loop')];
  }
  if (laidStart === start && Math.abs(laidEnd - end) <= LINE_UP) return [];
  return [finding('loop', `${id}/chunks.json`, `its loop is ${laidStart} to ${laidEnd}, where TRACKS' ` +
    `${track.loop[0]} to ${track.loop[1]} s is ${start} to ${end}: make the track again and copy the loop it prints`)];
}

/** `opus`, `opus-rate`: each chunk's header and its bytes for the music it holds. */
function checkChunks(root: string, id: string, manifest: ChunkManifest, cue: boolean): Finding[] {
  const findings: Finding[] = [];
  const [start, end] = manifest.loop;
  const length = cue || start === end ? end : end + manifest.pad;
  let bytes = 0;
  let frames = 0;
  manifest.chunks.forEach((span, index) => {
    const name = chunkName(id, index);
    const path = join(root, MUSIC_DIR, id, name);
    if (!existsSync(path)) return;
    const data = readFileSync(path);
    const format = opusProblem(data);
    if (format) findings.push(finding('opus', `${id}/${name}`, format));
    const [from, to] = heldBy(manifest, span, length);
    const kbps = kbpsOf(data.length, (to - from) / CHUNK_RATE);
    if (kbps > OPUS_KBPS.chunkMost) {
      findings.push(finding('opus-rate', `${id}/${name}`, `${kbps.toFixed(1)} kbps, over ${OPUS_KBPS.chunkMost}`));
    }
    bytes += data.length;
    frames += to - from;
  });
  const average = kbpsOf(bytes, frames / CHUNK_RATE);
  if (frames && (average < OPUS_KBPS.least || average > OPUS_KBPS.most)) {
    findings.push(finding('opus-rate', `${id}/`, `its chunks average ${average.toFixed(1)} kbps, not ` +
      `${OPUS_KBPS.least} to ${OPUS_KBPS.most}: make codes them at a ${KBPS} kbps target`));
  }
  return findings;
}

/** What's wrong with a chunk's header, or null. */
function opusProblem(data: Uint8Array): string | null {
  let header;
  try {
    header = readWebmHeader(data);
  } catch (error) {
    return `not WebM: ${(error as Error).message}`;
  }
  if (header.docType !== 'webm') return `a ${header.docType ?? 'nameless'} document, not WebM`;
  if (header.tracks.length !== 1) return `${header.tracks.length} tracks, not one`;
  const [track] = header.tracks;
  if (track.type !== 2 || track.codec !== 'A_OPUS') return `its track is ${track.codec ?? 'unnamed'}, not Opus audio`;
  if (track.rate !== CHUNK_RATE) return `${track.rate ?? 'no'} Hz, not ${CHUNK_RATE}`;
  if (track.channels !== 2) return `${track.channels ?? 'no'} channels, not stereo`;
  return null;
}

/** `mp3`, `mp3-rate`, `mp3-length`: the whole track's header against the standard and its loop. */
function checkMp3(tree: MusicTree, id: string, manifest: ChunkManifest | null, cue: boolean): Finding[] {
  const file = `${id}.mp3`;
  const path = join(tree.root, MUSIC_DIR, file);
  if (!existsSync(path)) return [];
  const data = readFileSync(path);
  let header;
  try {
    header = readMp3Header(data);
  } catch (error) {
    return [finding('mp3', file, `not an MP3: ${(error as Error).message}`)];
  }
  const wrong = (message: string) => [finding('mp3', file, message)];
  if (!header.layer3) return wrong('not MPEG-1 Layer III');
  if (header.rate !== MP3_RATE) return wrong(`${header.rate} Hz, not ${MP3_RATE}`);
  if (header.channels !== 2) return wrong('mono, not stereo');
  if (header.tag !== 'Xing') return wrong(header.tag === 'Info' ? 'CBR, not LAME\'s VBR' : 'no Xing tag: not VBR');
  const samples = mp3Samples(header);
  if (samples === null || header.encoder === null) return wrong('no LAME tag: its decoder delay isn\'t known');
  const seconds = samples / MP3_RATE;
  const findings: Finding[] = [];
  const kbps = kbpsOf(data.length, seconds);
  if (kbps < MP3_KBPS.least || kbps > MP3_KBPS.most) {
    findings.push(finding('mp3-rate', file, `${kbps.toFixed(1)} kbps, not ${MP3_KBPS.least} to ${MP3_KBPS.most}`));
  }
  if (cue) {
    if (manifest && isPair(manifest.loop) && Math.abs(seconds - manifest.loop[1] / CHUNK_RATE) > LENGTH_SLACK) {
      findings.push(finding('mp3-length', file, 'the cue duration differs from its Opus chunks'));
    }
    return findings;
  }
  const loopEnd = tree.tracks[id].loop[1];
  const once = tree.tracks[id].once;
  const wanted = once ? loopEnd : loopEnd + TAIL_PAST_LOOP;
  if (Math.abs(seconds - wanted) > LENGTH_SLACK) {
    findings.push(finding('mp3-length', file, `plays ${seconds.toFixed(4)} s, where its loop's end at ${loopEnd} s ` +
      `and make's tail make ${wanted.toFixed(4)}: TRACKS' loop isn't the one this MP3 was made with`));
  }
  if (manifest && Array.isArray(manifest.loop) && !once &&
    (manifest.loop[1] + manifest.pad) / CHUNK_RATE > seconds) {
    findings.push(finding('mp3-length', file, 'ends before the loop\'s last chunk and its pad: the chunks aren\'t ' +
      'this MP3\'s'));
  }
  return findings;
}

/** `docs`: the README's table of tracks. */
function checkReadme(tree: MusicTree): Finding[] {
  const path = join(tree.root, README);
  if (!existsSync(path)) return [finding('docs', README, 'missing')];
  const rows = new Map<string, string>();
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const row = /^\| `([a-z0-9-]+)\.mp3` \|.*\| ([\d.]+) to ([\d.]+) \|\s*$/.exec(line);
    if (row) rows.set(row[1], `${Number(row[2])} to ${Number(row[3])}`);
  }
  const findings: Finding[] = [];
  for (const [id, track] of Object.entries(tree.tracks)) {
    const loop = `${track.loop[0]} to ${track.loop[1]}`;
    const row = rows.get(id);
    if (row === undefined) findings.push(finding('docs', README, `no row for ${id} in the table of tracks`));
    else if (row !== loop) findings.push(finding('docs', README, `${id}'s row loops ${row}, TRACKS ${loop}`));
  }
  for (const id of rows.keys()) {
    if (!(id in tree.tracks)) findings.push(finding('docs', README, `a row for ${id}, which isn't in TRACKS`));
  }
  return findings;
}

/** `lab`: `lab musicstream` can check every track. */
function checkLab(tree: MusicTree): Finding[] {
  const path = join(tree.root, LAB_STREAM);
  if (!existsSync(path)) return [finding('lab', LAB_STREAM, 'missing')];
  const choices = /choices:\s*\[([^\]]*)\]/.exec(readFileSync(path, 'utf8'));
  const named = new Set([...(choices?.[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1]));
  return Object.keys(tree.tracks).filter((id) => !named.has(id)).map((id) =>
    finding('lab', LAB_STREAM, `--tracks' choices leave out ${id}: the browser's Opus decoder never checks it`));
}

function kbpsOf(bytes: number, seconds: number): number {
  return (bytes * 8) / seconds / 1000;
}

/** A finding at `file`, a path in the music's folder (or from the root, where it says so). */
function finding(rule: Rule, file: string, message: string): Finding {
  const fromRoot = file.startsWith('tools/') || file.startsWith('src/');
  return { rule, file: fromRoot ? file : `${MUSIC_DIR}/${file}`, message };
}
