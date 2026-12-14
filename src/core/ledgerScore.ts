// A short score for the ledger, on the music slider. Each phrase starts on its picture cue so a skip
// or an interruption can fade it immediately without leaving scheduled music behind.
import { audioContext, guard, musicOutput, noise } from './audio';
import { foregroundScore } from './music';

const latch = guard(() => {
  noise({ freq: 430, sweep: 170, dur: 0.19, gain: 0.08 });
  noise({ freq: 3100, q: 3, dur: 0.08, gain: 0.045 });
});

export function ledgerScore(offline?: OfflineAudioContext) {
  const ctx = offline ?? audioContext(), output = offline?.destination ?? musicOutput();
  const bus = ctx && output ? ctx.createGain() : null;
  if (bus && output) {
    bus.connect(output);
    if (!offline) foregroundScore(true);
  }
  // A low bowed fifth and a figure of three plucked notes, returned an octave higher in the stones.
  function note(midi: number, duration: number, bell = false) {
    if (!bus || !ctx || (!offline && ctx.state !== 'running')) return;
    const now = ctx.currentTime;
    for (const [partial, strength] of bell ? [[1, 0.016], [2.01, 0.004], [3.98, 0.002]] : [[1, 0.017], [2.003, 0.005], [3, 0.002]]) {
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12) * partial;
      oscillator.connect(gain).connect(bus);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(strength, now + (bell ? 0.012 : 0.7));
      gain.gain.exponentialRampToValueAtTime(0.00005, now + duration);
      oscillator.start(now);
      oscillator.stop(now + duration);
    }
  }
  const phrases = [
    [1.25, 50, 57], [3.8, 62], [4.6, 65], [5.3, 69], [6.5, 46, 53],
    [9, 48, 55], [11, 50, 57], [13, 62, 65], [16, 46, 53], [19, 48, 55], [22, 50, 57, 66],
  ];
  let next = 0, bolts = 0, lit = 0;
  return {
    play(t: number, count: number) {
      while (next < phrases.length && t >= phrases[next][0]) {
        const [at, ...chord] = phrases[next++];
        if (t - at < 0.5) for (const pitch of chord) note(pitch, chord.length === 1 ? 2 : 5, chord.length === 1);
      }
      const clicks = Number(t >= 4.7) + Number(t >= 5.3) + Number(t >= 6.5);
      if (clicks > bolts) { latch(); bolts = clicks; }
      if (count > lit) { note([74, 77, 81, 84, 86][lit % 5], 1.9, true); lit = count; }
    },
    stop() {
      if (!ctx || !bus) return;
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.045);
      if (!offline) foregroundScore(false);
    },
  };
}
