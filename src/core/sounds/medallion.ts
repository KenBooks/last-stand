// Each light stirs the same wash of sound. The rim takes 0.42 s per stone, so the
// tails overlap and the ear follows the light without hearing a second melody.
import { guard, voice } from '../audio';
import { CHALLENGE_IDS } from '../../data/challenges';

const duration = 1.5;

const light = guard((index: number = 0) => {
  const v = voice(0, 0.32);
  const angle = (index + 0.5) * 2 * Math.PI / CHALLENGE_IDS.length;
  const pan = 0.26 * Math.sin(angle);
  // A soft bed that outlasts the gap between lights. Scatter narrow glints over
  // it with slightly different attacks so the rim never ticks like a metronome.
  function brush(hz: number, q: number, level: number, attack: number, width: number) {
    const band = v.sweep('bandpass', hz, hz * 0.93, duration, q);
    const gain = v.lane(0, pan + width);
    gain.gain.setValueAtTime(0, v.t);
    gain.gain.linearRampToValueAtTime(level, v.t + attack);
    gain.gain.exponentialRampToValueAtTime(level * 0.43, v.t + attack + 0.38);
    gain.gain.exponentialRampToValueAtTime(0.0001, v.t + duration);
    v.loop(band);
    band.connect(gain);
  }
  const shade = 1 + 0.035 * Math.cos(2.4 * index);
  brush(460, 5, 0.168, 0.27, 0);
  brush(980 * shade, 12, 0.082, 0.19, -0.26);
  brush(2150 / shade, 22, 0.046, 0.13, 0.31);
  brush(3530 * shade, 26, 0.033, 0.24, -0.4);
  v.start();
  v.stopAt(v.t + duration);
  return () => {
    if (v.c.currentTime < v.t + duration) v.end(0.045);
  };
}, 'cue');

export const medallionSounds = { light };
