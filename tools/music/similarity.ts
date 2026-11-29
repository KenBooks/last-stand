// How alike a piece is to itself, moment by moment: its self-similarity drawn as a picture (time across and down,
// brighter the more alike), where a section that comes back shows as a line parallel to the diagonal, a lag of the
// period off it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import type { Audio } from './audio.ts';
import { dotRows, type Frames, pooled } from './frames.ts';
import { ANALYSIS_RATE, features, HOP } from './period.ts';
import { roundHalfEven } from './dsp/stats.ts';

/** the picture's pixels a second, and how far from white the least alike is drawn (cosine) */
const PIXELS_A_SECOND = 4;
const FLOOR = 0.3;
/** a tick and its label every so many seconds, and the margin they're drawn in (px) */
const TICK = 10;
const MARGIN = 36;

/** The piece's frames averaged into moments a pixel each, each scaled to length 1. */
export function moments(audio: Audio): Frames {
  const perPixel = Math.max(1, roundHalfEven(ANALYSIS_RATE / HOP / PIXELS_A_SECOND));
  return pooled(features(audio), perPixel);
}

/** How alike two moments are as a grey (0 to 255, truncated as numpy's `astype(uint8)`). */
function grey(pooledMoments: Frames, row: number, column: number): number {
  const alike = (dotRows(pooledMoments, row, column) - FLOOR) / (1 - FLOOR);
  return Math.trunc(Math.min(1, Math.max(0, alike)) * 255);
}

/** The piece's self-similarity as a picture at `path`, its seconds ticked, and each [from, to] mark ringed. */
export function drawMap(audio: Audio, path: string, marks: [number, number][] = []): void {
  const pooledMoments = moments(audio);
  const side = pooledMoments.count;
  const canvas = createCanvas(side + MARGIN, side + MARGIN);
  const context = canvas.getContext('2d');
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const pixels = context.createImageData(side, side);
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const value = grey(pooledMoments, row, column);
      const at = (row * side + column) * 4;
      pixels.data.set([value, value, value, 255], at);
    }
  }
  context.putImageData(pixels, MARGIN, MARGIN);
  drawTicks(context, audio.seconds);
  drawMarks(context, marks);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, canvas.toBuffer('image/png'));
}

type Context = ReturnType<ReturnType<typeof createCanvas>['getContext']>;

/** A tick and the second's label every `TICK` seconds, along the top and down the left. */
function drawTicks(context: Context, seconds: number): void {
  context.fillStyle = 'black';
  context.font = '10px sans-serif';
  context.textBaseline = 'top';
  for (let second = 0; second <= Math.trunc(seconds); second += TICK) {
    const at = MARGIN + second * PIXELS_A_SECOND;
    context.fillRect(at, MARGIN - 6, 1, 7);
    context.fillRect(MARGIN - 6, at, 7, 1);
    context.fillText(String(second), at + 2, 2);
    context.fillText(String(second), 2, at + 2);
  }
}

/** A red ring round each [from, to] mark. */
function drawMarks(context: Context, marks: [number, number][]): void {
  context.strokeStyle = 'red';
  context.lineWidth = 2;
  for (const [start, end] of marks) {
    context.beginPath();
    context.arc(MARGIN + start * PIXELS_A_SECOND, MARGIN + end * PIXELS_A_SECOND, 4, 0, 2 * Math.PI);
    context.stroke();
  }
}
