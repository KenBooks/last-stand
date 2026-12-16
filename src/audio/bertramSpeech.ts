// Mouth opening in millimetres and lip rounding, from spread (-1) to pursed (+1).
// All times below are in the joined recording.
import { clamp, lerp, smooth } from '../util';

const mouth = {
  shut: [0, 0], m: [0, 0.2], f: [1.4, -0.32], s: [1.9, -0.53], t: [3, -0.12],
  i: [5.5, -0.78], e: [8, -0.62], a: [12, -0.22], uh: [7, 0.05], r: [5, 0.36],
  o: [10, 0.76], w: [3.5, 1],
} as const;

const keys: [number, keyof typeof mouth][] = [
  // Welcome, my friend.
  [0.33, 'shut'], [0.42, 'w'], [0.56, 'e'], [0.68, 't'], [0.8, 'uh'], [0.93, 'm'],
  [1, 'm'], [1.12, 'a'], [1.2, 'f'], [1.31, 'r'], [1.44, 'e'], [1.59, 't'], [1.68, 'shut'],
  // Lovely to see a new face in here.
  [2.29, 'shut'], [2.36, 't'], [2.44, 'uh'], [2.54, 'f'], [2.64, 'i'], [2.77, 'w'],
  [2.87, 's'], [2.99, 'i'], [3.09, 'uh'], [3.22, 'w'], [3.36, 'f'], [3.5, 'e'],
  [3.65, 's'], [3.78, 'i'], [3.88, 't'], [4, 'i'], [4.11, 'r'], [4.21, 'shut'],
  // You look like you could use a drink.
  [4.93, 'shut'], [5.03, 'w'], [5.15, 't'], [5.23, 'uh'], [5.32, 't'], [5.46, 'a'],
  [5.58, 'i'], [5.67, 'w'], [5.74, 't'], [5.83, 'uh'], [5.93, 'w'], [6.05, 's'],
  [6.14, 'uh'], [6.23, 't'], [6.3, 'r'], [6.41, 'i'], [6.54, 't'], [6.69, 'shut'],
  // It’s on the house.
  [6.94, 'shut'], [7.03, 'i'], [7.11, 's'], [7.22, 'o'], [7.31, 't'], [7.39, 'uh'],
  [7.52, 'a'], [7.63, 'w'], [7.76, 's'], [7.87, 'shut'],
  // The inserts keep playing the performance on the far side of the bar.
  // Ale to keep you standing. One vowel gliding into the L before the T of "to".
  [8.53, 'shut'], [8.67, 'e'], [8.79, 'i'], [8.9, 't'], [9, 'w'], [9.1, 'i'], [9.2, 'm'], [9.29, 'w'],
  [9.39, 's'], [9.55, 'a'], [9.68, 't'], [9.81, 'i'], [9.98, 'shut'],
  [10.4, 'shut'], [10.47, 's'], [10.59, 'a'], [10.76, 'r'], [11, 't'], [11.13, 'w'],
  [11.24, 'i'], [11.33, 'm'], [11.44, 'w'], [11.53, 'm'], [11.65, 'o'], [11.76, 'f'],
  [11.84, 'i'], [11.94, 'shut'],
  [12.38, 'm'], [12.53, 'i'], [12.66, 't'], [12.81, 'r'], [13, 'i'], [13.1, 'f'],
  [13.18, 'w'], [13.29, 'm'], [13.41, 'i'], [13.56, 'w'], [13.76, 'i'], [13.85, 't'],
  [14.05, 'a'], [14.22, 'r'], [14.32, 't'], [14.4, 'shut'],
  // My father called it bad business.
  [15.43, 'm'], [15.58, 'a'], [15.72, 'f'], [15.86, 'a'], [16.02, 'r'], [16.15, 'o'],
  [16.25, 't'], [16.36, 'i'], [16.44, 'shut'], [16.55, 'm'], [16.68, 'a'], [16.78, 't'],
  [16.85, 'm'], [16.98, 'i'], [17.08, 's'], [17.23, 'i'], [17.38, 's'], [17.5, 'shut'],
  // I call it looking after my regulars.
  [18, 'shut'], [18.14, 'a'], [18.27, 'i'], [18.4, 'o'], [18.54, 'i'], [18.65, 'shut'],
  [18.77, 'shut'], [18.86, 'o'], [18.97, 'i'], [19.1, 'a'], [19.18, 'f'], [19.29, 'r'],
  [19.38, 'm'], [19.48, 'a'], [19.58, 'r'], [19.68, 'e'], [19.8, 'w'], [19.92, 'uh'],
  [20.03, 's'], [20.15, 'shut'],
];

const rise = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));

/** Key the closures independently of loudness. The smile remains after his last word. */
export function sayWelcome(t: number, pose: (gap: number, round: number, blink: number, brow: number, smile: number) => void) {
  let next = 1;
  while (next < keys.length - 1 && keys[next][0] < t) next++;
  const [from, a] = keys[next - 1], [to, b] = keys[next];
  const k = rise(t, from, to);
  const blinkAt = [1.92, 4.47, 7.92, 11.93, 14.88, 17.71, 20.57];
  let blink = 0;
  for (const at of blinkAt) blink += rise(t, at - 0.12, at) - rise(t, at + 0.02, at + 0.19);
  const brow = 0.74 * (rise(t, 0.2, 0.68) - rise(t, 1.1, 1.6))
    + 0.46 * (rise(t, 2.34, 2.73) - rise(t, 3.56, 4.12))
    + 0.62 * (rise(t, 4.87, 5.32) - rise(t, 6.46, 7.08))
    - 0.31 * (rise(t, 15.49, 16.12) - rise(t, 17.09, 17.72))
    + 0.72 * (rise(t, 17.94, 18.32) - rise(t, 19.63, 20.64));
  const smile = 0.73 * (rise(t, 0.31, 1.28) - rise(t, 3.88, 5.4))
    + 0.33 * (rise(t, 6.83, 7.9) - rise(t, 14, 15.4))
    + 0.89 * (rise(t, 17.31, 19.18) - rise(t, 20.49, 21.1));
  pose(lerp(mouth[a][0], mouth[b][0], k), lerp(mouth[a][1], mouth[b][1], k), blink, brow, smile);
}
