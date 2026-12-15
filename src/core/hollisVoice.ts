// Times in the supplied Hollis recording. Cut only in the room tone. The voice and the captions
// share each added pause, so one can never run ahead of the other when the timing changes.
import { clamp, smooth } from '../util';
import { CHALLENGE_REWARD } from '../data/quests/challenges';

export const hollisLines = [
  { cut: 0, spoken: 0, delay: 0.28, level: 1.95, text: 'Forty winters, and no one’s ever asked to borrow this book.' },
  { cut: 4.51, spoken: 4.8, delay: 0.28, level: 1.18, text: 'A good place for a vault, wouldn’t you say?' },
  { cut: 7.78, spoken: 8.16, delay: 0.28, level: 1, text: 'There you are. The Marshal’s Medallion.' },
  { cut: 11, spoken: 11.27, delay: 0.28, level: 1.28, text: 'Watch the rim.' },
  { cut: 12.3, spoken: 12.59, delay: 0.28, level: 0.86, text: 'It remembers your victories.' },
  { cut: 14.4, spoken: 14.62, delay: 0.42, level: 1, text: 'Each new challenge won at the War Table lights one stone.' },
  { cut: 18.04, spoken: 18.24, delay: 0.46, level: 1,
    text: `Each stone gives all your heroes ${CHALLENGE_REWARD.energyPerClear}% more maximum energy.` },
  { cut: 22.4, spoken: 22.67, delay: 0.5, level: 1.24, text: 'Take it. You’ve earned that light.' },
];

const invitation = hollisLines[hollisLines.length - 1];
export const takeItAt = invitation.spoken + invitation.delay;

// Lip targets in the original take (seconds, before the edits above). A consonant can close the
// lips in the middle of a loud word. Key those closures and the silent breaths as well as the vowels.
// First number is the opening in mm, second runs from spread (-1) to rounded (+1).
const mouths = {
  rest: [0, 0], m: [0, 0.24], f: [1.4, -0.34], s: [2, -0.5], t: [3, -0.12],
  i: [5.5, -0.85], e: [8, -0.65], a: [13, -0.2], uh: [7, 0.05], r: [5, 0.4],
  o: [10, 0.75], w: [3.5, 1], sh: [3.2, 0.55],
} as const;
const cues: [number, keyof typeof mouths][] = [
  // Forty winters
  [0, 'rest'], [0.08, 'f'], [0.25, 'o'], [0.32, 'r'], [0.38, 't'], [0.46, 'i'],
  [0.57, 'w'], [0.69, 'i'], [0.76, 't'], [0.84, 'uh'], [0.92, 'r'], [1, 's'], [1.24, 'rest'],
  // and no one's ever asked to borrow this book
  [1.65, 'rest'], [1.76, 'e'], [1.84, 't'], [1.94, 'o'], [2.01, 'w'], [2.11, 'uh'],
  [2.23, 's'], [2.36, 'e'], [2.44, 'f'], [2.51, 'r'], [2.6, 'a'], [2.75, 's'],
  [2.83, 't'], [2.9, 'w'], [3.02, 'm'], [3.12, 'a'], [3.25, 'r'], [3.37, 'o'],
  [3.48, 't'], [3.56, 'i'], [3.64, 's'], [3.76, 'm'], [3.89, 'o'], [4, 'w'], [4.16, 'rest'],
  // A good place for a vault, wouldn't you say? Keep the lips together through the chuckle.
  [4.72, 'rest'], [4.81, 'uh'], [4.93, 'o'], [5.03, 'm'], [5.13, 'e'], [5.23, 's'],
  [5.32, 'f'], [5.43, 'r'], [5.51, 'uh'], [5.58, 'f'], [5.7, 'o'], [5.83, 't'],
  [5.94, 'rest'], [6.06, 'w'], [6.16, 'uh'], [6.27, 't'], [6.35, 'sh'], [6.42, 'w'],
  [6.49, 's'], [6.58, 'e'], [6.7, 'i'], [6.83, 'rest'],
  // There you are. The Marshal's Medallion.
  [8.08, 'rest'], [8.16, 't'], [8.26, 'e'], [8.39, 'w'], [8.51, 'a'], [8.66, 'r'],
  [8.81, 'rest'], [9.21, 'rest'], [9.29, 't'], [9.35, 'uh'], [9.41, 'm'], [9.53, 'a'],
  [9.63, 'r'], [9.72, 'sh'], [9.81, 'uh'], [9.91, 's'], [9.99, 'm'], [10.07, 'uh'],
  [10.17, 't'], [10.29, 'a'], [10.39, 'e'], [10.47, 't'], [10.54, 'i'], [10.62, 'uh'],
  [10.72, 't'], [10.83, 'rest'],
  // Watch the rim. It remembers your victories.
  [11.18, 'rest'], [11.26, 'w'], [11.36, 'a'], [11.49, 'sh'], [11.59, 't'], [11.67, 'uh'],
  [11.74, 'r'], [11.85, 'i'], [11.99, 'm'], [12.1, 'rest'], [12.52, 'rest'], [12.61, 'i'],
  [12.69, 't'], [12.77, 'r'], [12.84, 'i'], [12.93, 'm'], [13.02, 'e'], [13.11, 'm'],
  [13.19, 'r'], [13.26, 's'], [13.38, 'o'], [13.49, 'f'], [13.57, 'i'], [13.67, 't'],
  [13.76, 'r'], [13.85, 'i'], [14, 's'], [14.17, 'rest'],
  // Each new challenge won at the War Table lights one stone.
  [14.53, 'rest'], [14.65, 'i'], [14.75, 'sh'], [14.84, 't'], [14.96, 'w'], [15.1, 'sh'],
  [15.22, 'a'], [15.34, 't'], [15.42, 'e'], [15.51, 'sh'], [15.59, 'w'], [15.68, 'uh'],
  [15.76, 'e'], [15.85, 't'], [15.94, 'w'], [16.05, 'o'], [16.14, 'r'], [16.22, 't'],
  [16.31, 'e'], [16.41, 'm'], [16.49, 'uh'], [16.56, 't'], [16.7, 'a'], [16.82, 'i'],
  [16.92, 's'], [17.01, 'w'], [17.13, 'uh'], [17.29, 's'], [17.41, 't'], [17.55, 'o'],
  [17.72, 'w'], [17.85, 'rest'],
  // Each stone gives all your heroes one percent more maximum energy.
  [18.15, 'rest'], [18.25, 'i'], [18.36, 'sh'], [18.45, 's'], [18.53, 't'], [18.65, 'o'],
  [18.81, 't'], [18.9, 'i'], [18.99, 'f'], [19.07, 's'], [19.21, 'a'], [19.34, 't'],
  [19.44, 'o'], [19.57, 'i'], [19.71, 'r'], [19.84, 'o'], [19.98, 's'], [20.04, 'w'],
  [20.13, 'uh'], [20.2, 'm'], [20.28, 'r'], [20.36, 's'], [20.47, 'e'], [20.54, 't'],
  [20.6, 'm'], [20.7, 'o'], [20.8, 'm'], [20.93, 'a'], [21.02, 's'], [21.12, 'i'],
  [21.2, 'm'], [21.28, 'uh'], [21.37, 'm'], [21.47, 'e'], [21.6, 't'], [21.71, 'r'],
  [21.83, 'sh'], [21.97, 'i'], [22.16, 'rest'],
  // Take it. You've earned that light.
  [22.58, 'rest'], [22.66, 't'], [22.78, 'e'], [22.86, 't'], [22.98, 'i'], [23.09, 't'],
  [23.2, 'rest'], [23.57, 'rest'], [23.68, 'i'], [23.78, 'w'], [23.9, 'f'], [24.04, 'uh'],
  [24.18, 'r'], [24.28, 't'], [24.39, 'e'], [24.55, 't'], [24.7, 'a'], [24.84, 'i'],
  [24.96, 't'], [25.09, 'rest'],
];

// Times in the same take as the lips. Let the upper lids descend a little faster than
// they rise. Leave the eyes open through the first words of the invitation.
const blinks = [1.36, 4.28, 7.57, 10.99, 14.31, 18.02, 22.25, 23.38];
const rise = (t: number, at: number, duration: number) => smooth(clamp((t - at) / duration, 0, 1));

/** Sample by film time, so skipped frames, muted sound and the offline capture all give the same pose. */
export function hollisSpeech(time: number, pose: (gap: number, round: number, blink: number, brow: number, smile: number) => void): void {
  let line = hollisLines.length - 1;
  while (line && time < hollisLines[line].cut + hollisLines[line].delay) line--;
  const t = time - hollisLines[line].delay;
  if (t <= 0 || t >= cues[cues.length - 1][0]) return pose(0, 0, 0, 0, 0);
  let lo = 0, hi = cues.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cues[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const [start, a] = cues[lo], [end, b] = cues[hi];
  const u = (t - start) / (end - start), blend = u * u * (3 - 2 * u);
  const [gap, round] = mouths[a], [nextGap, nextRound] = mouths[b];
  let blink = 0;
  for (const at of blinks) {
    if (t >= at - 0.14 && t <= at + 0.23)
      blink = rise(t, at - 0.14, 0.14) - rise(t, at + 0.018, 0.21);
  }
  const amused = rise(t, 6.56, 0.64) - rise(t, 7.56, 0.79);
  // Two small lifts of the cheeks on the breaths, with no jaw movement.
  const chuckle = rise(t, 7.08, 0.09) - rise(t, 7.17, 0.09) + rise(t, 7.26, 0.08) - rise(t, 7.34, 0.14);
  const smile = 0.88 * amused + 0.12 * chuckle + 0.25 * (rise(t, 22.37, 0.6) - rise(t, 24.83, 0.26));
  const brow = 0.54 * (rise(t, 0.04, 0.42) - rise(t, 0.85, 0.55))
    + rise(t, 6.55, 0.59) - rise(t, 7.33, 0.66)
    + 0.42 * (rise(t, 10.67, 0.42) - rise(t, 11.61, 0.42))
    + 0.68 * (rise(t, 22.34, 0.42) - rise(t, 23, 0.53));
  pose(gap + (nextGap - gap) * blend, round + (nextRound - round) * blend, blink, brow, smile);
}
