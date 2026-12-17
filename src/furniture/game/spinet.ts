// A struck string has several slightly sharp partials, each dying away
// faster than the one below it. Pair the high strings a few cents apart.
// Bake only pitches played, reusing their decays across repeated notes.
import { ELISE } from '../data/elise';
import { audioContext, musicOutput } from '../../core/audio';

const strings = new Map<number, AudioBuffer>();
function string(ctx: BaseAudioContext, midi: number): AudioBuffer {
  const cached = strings.get(midi);
  if (cached) return cached;
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const rate = 24000;
  const buffer = ctx.createBuffer(1, rate * 4, rate);
  const y = buffer.getChannelData(0);
  const bass = Math.min(1, Math.max(0, (65 - midi) / 15));
  const partials = [.88 - .39 * bass, .11 + .33 * bass, .027 + .21 * bass, .018 + .095 * bass,
    .009 + .077 * bass, .004 + .035 * bass, .017 * bass, .005 * bass, .012 * bass, .008 * bass];
  for (let i = 0; i < partials.length; i++) {
    const h = i + 1;
    const freq = hz * h * Math.sqrt(1 + .00019 * (h * h - 1));
    if (freq > 9500) break;
    const decay = 1.21 + hz / 680 + .44 * i + .12 * i * i;
    const r = Math.exp(-decay / rate);
    // The centre string keeps ringing when its two neighbours beat out of phase.
    for (const offset of [-.00062, 0, .00079]) {
      const angle = 2 * Math.PI * freq * (1 + offset) / rate;
      const k = 2 * Math.cos(angle) * r;
      let last = -Math.sin(angle) * partials[i] * (offset ? .55 : .9), now = 0;
      const n = Math.min(y.length, Math.ceil(9 * rate / decay));
      for (let j = 0; j < n; j++) {
        y[j] += now;
        const next = k * now - r * r * last;
        last = now;
        now = next;
      }
    }
  }
  // The felt hammer hits the soundboard before the strings settle.
  // The direct attack falls away faster than the sympathetic ringing.
  let seed = midi, felt = 0, hammer = 1;
  const fall = Math.exp(-(6 + hz / 95) / rate);
  for (let i = 0; i < y.length; i++) {
    if (i < 1440) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      felt += .19 * (seed / 4294967296 - .5 - felt);
      y[i] += felt * .65 * Math.exp(-i / 370);
    }
    y[i] *= (.49 + .81 * hammer) * Math.min(1, i / 112);
    hammer *= fall;
  }
  strings.set(midi, buffer);
  return buffer;
}

/** Schedule ahead of repaint. A stopped recital disconnects even its pending attacks. */
export function playSpinet(ctx: BaseAudioContext, output: AudioNode, elapsed = 0) {
  const bus = ctx.createGain();
  bus.connect(output);
  // Two soft, unequal reflections keep the keyboard centred in the room.
  for (const side of [-1, 1]) {
    const echo = ctx.createDelay(.1), pan = ctx.createStereoPanner(), wet = ctx.createGain();
    echo.delayTime.value = .043 + .014 * side;
    pan.pan.value = side * .76;
    wet.gain.value = .14;
    bus.connect(echo).connect(wet).connect(pan).connect(output);
  }
  const zero = ctx.currentTime + .03 - elapsed;
  let index = 0;
  while (index < ELISE.length && ELISE[index][0] < elapsed * 1000) index++;
  const advance = (ahead = .24) => {
    const elapsed = ctx.currentTime - zero;
    while (index < ELISE.length && ELISE[index][0] / 1000 <= elapsed + ahead) {
      const [ms, velocity, ...chord] = ELISE[index++];
      const at = zero + ms / 1000;
      if (at < ctx.currentTime - .07) continue;
      const gap = index < ELISE.length ? (ELISE[index][0] - ms) / 1000 : 4;
      for (const pitch of chord) {
        const key = ctx.createBufferSource(), gain = ctx.createGain();
        key.buffer = string(ctx, pitch);
        key.connect(gain).connect(bus);
        const volume = .072 * (velocity / 80) ** 1.7 / chord.length ** .39;
        const damp = at + Math.min(3.5, Math.max(gap * 2, pitch < 60 ? .68 : .58));
        gain.gain.setValueAtTime(volume, at);
        gain.gain.setTargetAtTime(0, damp, .13);
        key.start(at);
        key.stop(damp + .8);
      }
    }
    return elapsed;
  };
  return { advance, stop() {
    bus.gain.setTargetAtTime(0, ctx.currentTime, .032);
    window.setTimeout(() => bus.disconnect(), 240);
  } };
}

export function startSpinet(elapsed: number) {
  const ctx = audioContext(), output = musicOutput();
  return ctx?.state === 'running' && output ? playSpinet(ctx, output, elapsed) : undefined;
}
