// The Ember & Oak's hearthfinch. Each syllable is a single short voice. Sample
// the hero and camera again on every note, even in the middle of a phrase.
import { blowAt, glide, guard, voice } from '../audio';

/** Metres from the hero to the cage and the component along the camera's right axis. */
export function cageMix(distance: number, right: number) {
  const fade = Math.max(0, 1 - (distance / 6) ** 2);
  return {
    gain: fade * fade / (1 + 0.33 * distance * distance),
    pan: 0.82 * Math.max(-1, Math.min(1, right / Math.max(0.65, distance))),
  };
}

type Call = 'chirp' | 'wings' | 'feet';

const sing = guard((kind: Call = 'chirp', distance: number = 0.8, right: number = 0,
  pitch: number = 1550, length: number = 0.16, bend: number = 1.35) => {
  const { gain, pan } = cageMix(distance, right);
  if (gain < 0.004) return;
  const v = voice(0, 0);
  const out = v.lane(gain, pan);
  if (kind === 'chirp') {
    // One breath, with a fine edge of air and a quick pitch curl on the release.
    const breath = v.c.createGain();
    const t = v.t;
    breath.gain.setValueAtTime(0, t);
    breath.gain.linearRampToValueAtTime(0.057, t + length * 0.19);
    breath.gain.linearRampToValueAtTime(0.036, t + length * 0.62);
    breath.gain.linearRampToValueAtTime(0, t + length);
    breath.connect(out);
    const note = v.osc('sine', pitch, breath);
    note.frequency.setValueAtTime(pitch, t);
    note.frequency.exponentialRampToValueAtTime(pitch * bend, t + length * 0.44);
    note.frequency.exponentialRampToValueAtTime(pitch * (bend > 1 ? 0.92 : 1.08), t + length);
    v.lfo(26, 30, note.frequency);
    const air = glide(v, 'bandpass', 2.3, [[0, pitch * 1.6], [length, pitch]]);
    v.loop(air);
    air.connect(breath);
    v.start();
    v.stopAt(t + length + 0.01);
    return;
  }

  const flap = kind === 'wings';
  const rustle = glide(v, 'bandpass', flap ? 0.78 : 3,
    flap ? [[0, 1850], [0.16, 780], [0.34, 1610]] : [[0, 820], [0.08, 505]]);
  v.loop(rustle);
  for (const at of flap ? [0, 0.105, 0.21] : [0, 0.036]) {
    rustle.connect(blowAt(v, at, flap ? 0.068 : 0.094, flap ? 0.116 : 0.049, out, flap ? 0.035 : 0.002));
  }
  v.start();
  v.stopAt(v.t + (flap ? 0.39 : 0.11));
}, 'detail');

export const hearthfinch = { sing };
