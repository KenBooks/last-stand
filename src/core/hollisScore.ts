// The Sunken Key, in D minor. The cello's opening phrase passes up through
// the violas into two violin lines. The suspended ninth stays over the last D.
import { audioContext, musicOutput } from './audio';
import { mulberry } from '../util';

type Part = 'cello' | 'viola' | 'violin';
type Note = [number, number, number, number]; // time, MIDI pitch, duration, strength
const CELLO: Note[] = [
  [0, 50, 1.6, 1], [1.4, 57, 0.97, 0.82], [2.15, 53, 1.34, 0.98], [3.27, 52, 1.07, 0.85],
  [4.1, 50, 1.55, 0.88], [5.4, 45, 1.48, 0.72], [6.6, 46, 2.38, 1], [8.68, 48, 2.16, 0.94],
  [10.5, 45, 2.18, 0.86], [12.4, 38, 4.34, 1.35], [12.45, 50, 4.23, 0.9],
];
const VIOLAS: Note[] = [
  [0, 57, 3.55, 0.43], [3.25, 55, 1.12, 0.53], [4.1, 53, 2.74, 0.54],
  [6.6, 53, 2.51, 0.62], [8.68, 55, 2.16, 0.6], [10.5, 52, 2.17, 0.58],
  [12.4, 57, 4.23, 0.78], [12.48, 65, 4.12, 0.52],
];
// Short, overlapping bow strokes keep the music moving under the dialogue.
const FIGURE = [62, 65, 69, 65, 64, 65, 62, 57, 60, 64, 67, 64, 62, 65, 69, 65,
  62, 65, 70, 65, 69, 67, 64, 67, 72, 67, 64, 61, 64, 69];
FIGURE.forEach((pitch, i) => VIOLAS.push([i * 0.4125, pitch, 0.62, i % 4 ? 0.32 : 0.47]));
const VIOLINS: Note[] = [
  [1.85, 69, 1.82, 0.31], [3.3, 67, 1.06, 0.3], [4.1, 65, 2.74, 0.33],
  [6.6, 70, 1.34, 0.45], [7.62, 74, 1.37, 0.53], [8.68, 76, 1.27, 0.51],
  [9.6, 79, 1.24, 0.5], [10.5, 76, 1.31, 0.42], [11.5, 73, 1.24, 0.57],
  [6.66, 65, 2.38, 0.35], [8.72, 67, 2.15, 0.35], [10.53, 69, 2.12, 0.41],
  [12.4, 74, 4.19, 0.72], [12.44, 69, 4.15, 0.55], [13.61, 76, 3.05, 0.37],
];
const SCORE = (['cello', 'viola', 'violin'] as const).flatMap(part =>
  ({ cello: CELLO, viola: VIOLAS, violin: VIOLINS })[part].map(([at, key, length, gain]) =>
    ({ part, at, key, length, gain }))).sort((a, b) => a.at - b.at);

/** The game starts each bow stroke on its own frame. The sound lab schedules
 * the same strokes together in an offline context. */
export function playStrings(ctx: BaseAudioContext, out: AudioNode) {
  const bus = ctx.createGain(), rng = mulberry(1286);
  const notes = new Set<OscillatorNode>();
  const sections = new Map<Part, StereoPannerNode>();
  bus.connect(out);
  for (const part of ['cello', 'viola', 'violin'] as const) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = part === 'violin' ? -0.42 : part === 'cello' ? 0.32 : 0.05;
    pan.connect(bus);
    sections.set(part, pan);
  }

  let next = 0, stopped = false;
  function step(t: number, offline = false): void {
    if (stopped) return;
    while (next < SCORE.length && SCORE[next].at <= t) {
      const { part, at, key, length, gain } = SCORE[next++];
      if (!offline && t - at > 0.25) continue;
      const hz = 440 * 2 ** ((key - 69) / 12);
      const start = offline ? at : ctx.currentTime;
      const env = ctx.createGain(), end = start + length;
      const peak = 0.046 * gain;
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(peak * 0.69, start + 0.075);
      env.gain.linearRampToValueAtTime(peak, start + length * 0.43);
      env.gain.linearRampToValueAtTime(peak * 0.75, start + length * 0.68);
      env.gain.linearRampToValueAtTime(0, end);
      env.connect(sections.get(part)!);
      // Each desk has two players. Slightly different vibrato, bow pressure
      // and tuning broaden a held chord without a single shared tremolo.
      for (const side of [-1, 1]) {
        const osc = ctx.createOscillator(), harmonics = new Float32Array(32);
        for (let h = 1; h < harmonics.length; h++) {
          const f = h * hz;
          const body = 1 + 0.8 * Math.exp(-(((f - 490) / 160) ** 2)) + 0.6 * Math.exp(-(((f - 2100) / 710) ** 2));
          harmonics[h] = body * (0.76 + rng() * 0.42) / (h ** 1.14 * (1 + (f / 3400) ** 3));
        }
        osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(32), harmonics));
        osc.frequency.value = hz;
        const speed = 4.6 + rng() * 1.2, phase = rng() * 6.28;
        for (let j = 0; j < length * 30; j++) {
          const s = j / 30;
          const cents = side * 4.5 + Math.min(1, s * 3) * 11 * Math.sin(s * speed * Math.PI * 2 + phase);
          osc.detune.linearRampToValueAtTime(cents, start + s);
        }
        osc.connect(env);
        notes.add(osc);
        osc.onended = () => {
          notes.delete(osc);
          if (stopped && !notes.size) bus.disconnect();
        };
        osc.start(start + rng() * 0.026);
        osc.stop(end);
      }
    }
  }
  return {
    step,
    stop() {
      stopped = true;
      const now = ctx.currentTime;
      bus.gain.setTargetAtTime(0, now, 0.012);
      for (const osc of notes) osc.stop(now + 0.07);
      if (!notes.size) bus.disconnect();
    },
  };
}

export function hollisScore() {
  const ctx = audioContext(), out = musicOutput();
  if (ctx && out) return playStrings(ctx, out);
}
