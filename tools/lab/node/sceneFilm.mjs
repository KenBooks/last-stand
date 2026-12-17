// A scene's highlight made into an mp4 (`lab trialscenes --film`): the page pictures a screen every few frames, named
// `<scene>-<n>`; this writes them as numbered PNGs under `<dir>/film/<scene>/` and has ffmpeg (on the path) join each
// scene's into `<dir>/film/<scene>.mp4` at the requested frame rate.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { REPO } from './paths.mjs';

/** default frame rate for the key and victory highlights */
const RATE = 15;

/** The scene a frame belongs to: its label up to the dash. */
const sceneOf = (label) => label.split('-')[0];

/** One scene's frames written to `folder` as `0000.png`, `0001.png`... in the order they were taken. */
function writeFrames(folder, frames) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  frames.forEach((tile, index) => {
    const base64 = tile.png.slice(tile.png.indexOf(',') + 1);
    writeFileSync(join(folder, `${String(index).padStart(4, '0')}.png`), Buffer.from(base64, 'base64'));
  });
}

/** ffmpeg's joining of a folder's numbered frames into an mp4 that plays in any browser or phone; false where no
 *  ffmpeg is on the path (a lent PC has none: its frames are left to fetch and join here). */
function encode(folder, file, rate) {
  try {
    joinFrames(folder, file, rate);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

/** ffmpeg run over a folder's numbered frames. */
function joinFrames(folder, file, rate) {
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-framerate', String(rate), '-i', join(folder, '%04d.png'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', file,
  ]);
}

/** The text of a film run: each scene's mp4 and how many frames it is. */
export function filmWritten(results, dir, rate = RATE) {
  const lines = [];
  for (const [side, result] of results) {
    const byScene = new Map();
    for (const moment of result?.moments ?? []) {
      const scene = sceneOf(moment.label);
      byScene.set(scene, [...(byScene.get(scene) ?? []), ...moment.tiles]);
    }
    const film = join(dir, 'film');
    mkdirSync(film, { recursive: true });
    for (const [scene, frames] of byScene) {
      // (each side's frames a folder of its own: an A/B's second side wrote over the first's)
      const folder = join(film, `${side.filePrefix}${scene}`);
      writeFrames(folder, frames);
      const file = join(film, `${side.filePrefix}${scene}.mp4`);
      const seconds = (frames.length / rate).toFixed(1);
      const made = encode(folder, file, rate);
      const where = made ? relative(REPO, file) : `no ffmpeg on the path: its frames in ${relative(REPO, folder)}`;
      lines.push(`${side.filePrefix}${scene}: ${frames.length} frames, ${seconds} s: ${where}`);
    }
  }
  return lines.join('\n');
}
