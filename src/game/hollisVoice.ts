// Word offsets from the five ElevenLabs takes. The performance tags stay
// out of captions. Include the two breaths of laughter between the lines.
import { smooth } from '../util';

interface Line {
  at: number; until: number; text: string;
  words: [number, string][];
}

export const HOLLIS_LINES: Line[] = [
  { at: 0.58, until: 1.66, text: 'Here you are.',
    words: [[0, 'ie'], [0.31, 'iu'], [0.48, 'Ar'], [0.92, 'm']] },
  { at: 1.88, until: 4.87, text: 'Oh, you thought this was the key?',
    words: [[0, 'Oou'], [0.45, 'iuu'], [0.68, 'u'], [0.88, 'eOa'], [1.14, 'ei'], [1.46, 'uae'], [1.66, 'e'],
      [1.78, 'eii'], [2.18, 'm'], [2.37, 'm'], [2.42, 'ae'], [2.57, 'm'], [2.64, 'ae'], [2.76, 'm']] },
  { at: 5.25, until: 7.98, text: 'That one just opens the fireplace.',
    words: [[0, 'eae'], [0.44, 'ua'], [0.7, 'eae'], [1.1, 'Oome'], [1.42, 'e'], [1.67, 'fAirmAe'], [2.41, 'm']] },
  { at: 10.85, until: 13.43, text: 'This is the Sunken Key.',
    words: [[0, 'ei'], [0.51, 'm'], [0.68, 'm'], [0.71, 'ie'], [0.91, 'e'], [1.09, 'eaere'], [1.74, 'eii'], [2.22, 'm']] },
  { at: 15.06, until: 17.63, text: 'When you turn it… stand back.',
    words: [[0, 'uea'], [0.24, 'iu'], [0.51, 'ero'], [0.72, 'im'], [1.04, 'm'], [1.61, 'm'], [1.67, 'eaAe'], [2.19, 'mAae'], [2.57, 'm']] },
];

// Opening and rounding as shares of the full movement. "m" also closes for b and p.
const SHAPE: Record<string, [number, number]> = {
  m: [0, 0], f: [0.09, 0], i: [0.24, -0.45], e: [0.43, -0.24], a: [0.68, 0],
  A: [1, 0], O: [0.78, 0.62], o: [0.56, 0.76], u: [0.25, 1], r: [0.34, 0.36],
};

export function hollisMouth(t: number): [number, number] {
  const line = HOLLIS_LINES.find(l => t >= l.at && t < l.until);
  if (!line) return SHAPE.m;
  const elapsed = t - line.at;
  const words = line.words;
  const i = words.findIndex(([start]) => start > elapsed) - 1;
  if (i < 0) return SHAPE.m;
  const [from, sounds] = words[i], [end, next] = words[i + 1];
  const k = (elapsed - from) * sounds.length / (end - from), j = Math.floor(k);
  const a = SHAPE[sounds[j]], b = SHAPE[sounds[j + 1] ?? next[0]];
  const u = smooth(k - j);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}
