// A track made from a piece and its seam checked, on a synthetic piece (no MP3 coding in the way): the seam is clean
// where the track says to loop it, and heard 37 ms off it (the tool's canary); and a WAV read as soundfile reads it.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Audio, readWav } from '../audio.ts';
import { clean, even, fadeLevel, seams } from '../seam.ts';
import { crossfade, makeTrack } from '../track.ts';

const RATE = 44100;

/** `seconds` of a piece: a chord whose notes change every half second, so any two moments differ. */
function piece(seconds: number): Audio {
  const length = seconds * RATE;
  const left = new Float32Array(length);
  for (let n = 0; n < length; n++) {
    const step = Math.floor(n / (RATE / 2));
    const root = 220 * 2 ** ((step * 5) % 12 / 12);
    left[n] = 0.2 * Math.sin((2 * Math.PI * root * n) / RATE) + 0.1 * Math.sin((3 * Math.PI * root * n) / RATE);
  }
  return new Audio([left, left.map((value) => value * 0.8)], RATE);
}

test('a straight crossfade of a signal into itself is the signal', () => {
  const signal = Float32Array.from({ length: 100 }, (_, index) => Math.sin(index));
  assert.deepEqual(crossfade(signal, signal, true), signal);
});

test('the track loops cleanly where it says, and its seam put 37 ms off is heard', () => {
  const audio = piece(20);
  const track = makeTrack(audio, 2, 13.5, 2, 0);
  assert.equal(track.loopStart, 4.5);
  assert.equal(track.loopEnd, 16);
  assert.equal(track.audio.length, audio.at(13.5) + audio.at(2) + audio.at(1));
  const found = seams(track.audio, track.loopStart, track.loopEnd);
  assert.equal(found.length, 3);
  for (const seam of found) assert.ok(clean(seam), `a seam after ${seam.delay} s: ${seam.differsDb} dB`);
  const canary = seams(track.audio, track.loopStart, track.loopEnd + 0.037);
  assert.ok(canary.every((seam) => !clean(seam)), 'the seam 37 ms off went unheard');
  assert.ok(even(fadeLevel(track.audio, 13.5, 2)));
});

test('a 16-bit WAV is read as soundfile reads it, past a chunk before its data', () => {
  const samples = [0, 16384, -32768, 32767, 1, -1];
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, index) => data.writeInt16LE(sample, index * 2));
  const list = Buffer.from('LIST\x04\x00\x00\x00INFO', 'latin1');
  const format = Buffer.alloc(24);
  format.write('fmt ', 0, 'ascii');
  format.writeUInt32LE(16, 4);
  format.writeUInt16LE(1, 8);
  format.writeUInt16LE(2, 10);
  format.writeUInt32LE(48000, 12);
  format.writeUInt32LE(48000 * 4, 16);
  format.writeUInt16LE(4, 20);
  format.writeUInt16LE(16, 22);
  const dataHeader = Buffer.alloc(8);
  dataHeader.write('data', 0, 'ascii');
  dataHeader.writeUInt32LE(data.length, 4);
  const body = Buffer.concat([Buffer.from('WAVE', 'ascii'), format, list, dataHeader, data]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  const path = join(dirname(fileURLToPath(import.meta.url)), '..', 'out', 'test', 'tiny.wav');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([header, body]));
  const audio = readWav(path);
  assert.equal(audio.rate, 48000);
  assert.equal(audio.channels.length, 2);
  assert.deepEqual(Array.from(audio.channels[0]), [0, -1, 1 / 32768]);
  assert.deepEqual(Array.from(audio.channels[1]), [0.5, 32767 / 32768, -1 / 32768].map(Math.fround));
  assert.deepEqual(Array.from(audio.mono()), [0.25, Math.fround(-1 / 65536), 0]);
});
