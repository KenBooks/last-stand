// A piece of music's samples: read from a WAV or decoded as a browser decodes it (ffmpeg), resampled and encoded.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { roundHalfEven } from './dsp/stats.ts';

/** Samples, a Float32Array a channel, floats in -1..1, at `rate` a second. */
export class Audio {
  readonly channels: Float32Array[];
  readonly rate: number;

  constructor(channels: Float32Array[], rate: number) {
    this.channels = channels;
    this.rate = rate;
  }

  /** How many frames (samples a channel) it has. */
  get length(): number {
    return this.channels[0].length;
  }

  /** How long it plays (s). */
  get seconds(): number {
    return this.length / this.rate;
  }

  /** Its channels mixed into one (their mean, in float32 as numpy's mean of float32 frames). */
  mono(): Float32Array {
    const mixed = new Float32Array(this.length);
    const count = this.channels.length;
    for (let frame = 0; frame < this.length; frame++) {
      let sum = 0;
      for (const channel of this.channels) sum += channel[frame];
      mixed[frame] = sum / count;
    }
    return mixed;
  }

  /** The frame at `second` (rounded half to even, as Python's `round`). */
  at(second: number): number {
    return roundHalfEven(second * this.rate);
  }
}

/** A WAV's samples as soundfile reads them as float32 (integer PCM scaled by 2^(bits - 1), or float PCM). */
export function readWav(path: string): Audio {
  const bytes = readFileSync(path);
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`${path} isn't a WAV`);
  }
  let format = null as WavFormat | null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') format = wavFormat(bytes, body);
    if (id === 'data') {
      if (!format) throw new Error(`${path}: its data comes before its format`);
      return decodePcm(bytes.subarray(body, body + Math.min(size, bytes.length - body)), format);
    }
    offset = body + size + (size % 2);
  }
  throw new Error(`${path} has no data`);
}

/** A WAV's format chunk: integer (1) or float (3) PCM, its channels, rate and bits a sample. */
interface WavFormat {
  code: number;
  channels: number;
  rate: number;
  bits: number;
}

function wavFormat(bytes: Buffer, at: number): WavFormat {
  let code = bytes.readUInt16LE(at);
  const bits = bytes.readUInt16LE(at + 14);
  // WAVE_FORMAT_EXTENSIBLE: the sub-format's first two bytes are the code
  if (code === 0xfffe) code = bytes.readUInt16LE(at + 24);
  return { code, channels: bytes.readUInt16LE(at + 2), rate: bytes.readUInt32LE(at + 4), bits };
}

function decodePcm(data: Buffer, format: WavFormat): Audio {
  const width = format.bits / 8;
  const frames = Math.floor(data.length / (width * format.channels));
  const channels = Array.from({ length: format.channels }, () => new Float32Array(frames));
  const read = sampleReader(format);
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < format.channels; channel++) {
      channels[channel][frame] = read(data, (frame * format.channels + channel) * width);
    }
  }
  return new Audio(channels, format.rate);
}

/** How one sample of `format` is read as a float. */
function sampleReader(format: WavFormat): (data: Buffer, at: number) => number {
  if (format.code === 3 && format.bits === 32) return (data, at) => data.readFloatLE(at);
  if (format.code === 3 && format.bits === 64) return (data, at) => data.readDoubleLE(at);
  if (format.code !== 1) throw new Error(`a WAV of format ${format.code} isn't read`);
  if (format.bits === 16) return (data, at) => data.readInt16LE(at) / 32768;
  if (format.bits === 24) return (data, at) => data.readIntLE(at, 3) / 8388608;
  if (format.bits === 32) return (data, at) => data.readInt32LE(at) / 2147483648;
  throw new Error(`a WAV of ${format.bits} bits isn't read`);
}

/** A compressed file decoded by ffmpeg (a browser's decoder is ffmpeg's: its delay trimmed by the LAME header). */
export function decode(path: string, rate: number, channels = 2): Audio {
  const command = ['-v', 'error', '-i', path, '-f', 'f32le', '-ac', String(channels), '-ar', String(rate), '-'];
  return planarOf(runFfmpeg(command).stdout, rate, channels);
}

/** Interleaved little-endian float32 samples as an `Audio` of `channels` at `rate`. */
function planarOf(raw: Buffer, rate: number, channels: number): Audio {
  const frames = Math.floor(raw.length / (4 * channels));
  const planar = Array.from({ length: channels }, () => new Float32Array(frames));
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      planar[channel][frame] = raw.readFloatLE((frame * channels + channel) * 4);
    }
  }
  return new Audio(planar, rate);
}

/** `audio` as an MP3: LAME's VBR `quality` (0 best, 9 smallest), at `rate`, with no metadata. */
export function encodeMp3(audio: Audio, path: string, quality: number, rate: number): void {
  const count = audio.channels.length;
  const command = [
    '-v', 'error', '-y', '-f', 'f32le', '-ar', String(audio.rate), '-ac', String(count), '-i', '-',
    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', String(quality), '-ar', String(rate), path,
  ];
  runFfmpeg(command, interleaved(audio));
}

/** `audio` as Opus in WebM at a target of `kbps` (its VBR), at Opus's own 48 kHz, with no metadata: the same bytes
 *  each time it's made (`bitexact`: the muxer wrote a random id of 8 bytes twice in each file, and every make
 *  changed every chunk). */
export function encodeOpus(audio: Audio, path: string, kbps: number): void {
  const count = audio.channels.length;
  const command = [
    '-v', 'error', '-y', '-f', 'f32le', '-ar', String(audio.rate), '-ac', String(count), '-i', '-',
    '-map_metadata', '-1', '-fflags', '+bitexact',
    '-c:a', 'libopus', '-application', 'lowdelay', '-b:a', `${kbps}k`, '-ar', '48000', path,
  ];
  runFfmpeg(command, interleaved(audio));
}

/** `audio` at `rate` (ffmpeg's resampler). */
export function resample(audio: Audio, rate: number): Audio {
  const count = audio.channels.length;
  const command = [
    '-v', 'error', '-f', 'f32le', '-ar', String(audio.rate), '-ac', String(count), '-i', '-',
    '-f', 'f32le', '-ar', String(rate), '-ac', String(count), '-',
  ];
  return planarOf(runFfmpeg(command, interleaved(audio)).stdout, rate, count);
}

/** The samples interleaved frame by frame as little-endian float32. */
function interleaved(audio: Audio): Buffer {
  const count = audio.channels.length;
  const pcm = Buffer.alloc(audio.length * count * 4);
  for (let frame = 0; frame < audio.length; frame++) {
    for (let channel = 0; channel < count; channel++) {
      pcm.writeFloatLE(audio.channels[channel][frame], (frame * count + channel) * 4);
    }
  }
  return pcm;
}

/** ffmpeg run to its end with `input` on its stdin; its output, or an error with what it said. */
function runFfmpeg(args: string[], input?: Buffer): { stdout: Buffer } {
  const run = spawnSync('ffmpeg', args, { input, maxBuffer: 2 ** 31 - 1 });
  if (run.error) throw new Error(`couldn't run ffmpeg: ${run.error.message}`);
  if (run.status !== 0) throw new Error(`ffmpeg failed: ${run.stderr.toString().trim()}`);
  return { stdout: run.stdout };
}
