// The ledger is only a handspan across. Keep its catches close and dry, with the high glass
// notes reserved for the medallion itself.
import { blowAt, crack, glide, guard, iron, thump, voice } from '../audio';
import { VAULT } from '../../data/vault';

type Sound = ReturnType<typeof voice>;

/** Sliding contact, loudest in the middle of the hinge or lift's travel. */
function rub(v: Sound, duration: number, hz: number, q: number, level: number) {
  const band = glide(v, 'bandpass', q, [[0, hz], [duration * 0.45, hz * 1.48], [duration, hz * 0.81]]);
  const slide = v.c.createGain();
  slide.gain.setValueAtTime(0, v.t);
  slide.gain.linearRampToValueAtTime(level, v.t + duration * 0.28);
  slide.gain.linearRampToValueAtTime(level * 0.82, v.t + duration * 0.64);
  slide.gain.linearRampToValueAtTime(0, v.t + duration);
  v.loop(band);
  band.connect(slide).connect(v.out);
  return slide;
}

const cover = guard(() => {
  const v = voice(0, 0.035);
  crack(v, 0, 0.043);
  rub(v, VAULT.cover.duration, 850, 0.75, 0.064);
  thump(v, VAULT.cover.duration, 620, 170, 0.10, 0.16);
  v.start();
  v.stopAt(v.t + VAULT.cover.duration + 0.2);
  return v;
}, 'cue');

const dial = guard(() => {
  const v = voice(0, 0.055);
  for (const side of [-1, 1]) {
    const at = side < 0 ? 0 : 0.075;
    const ear = v.lane(1, 0.28 * side);
    crack(v, at, 0.072, ear, 1800);
    iron(v, at, 3, 780, 3200, 0.12, 0.18, ear);
  }
  v.start();
  v.stopAt(v.t + 0.35);
  return v;
}, 'cue');

/** The last bolt clears, the hinge strains, the iron leaf lands on its stop. */
const open = guard(() => {
  const v = voice(0, 0.075);
  const d = VAULT.door.duration;
  thump(v, 0, 960, 175, 0.20, 0.23);
  iron(v, 0.012, 4, 530, 2800, 0.13, 0.26);
  const hinge = rub(v, d, 395, 9, 0.34);
  v.lfo(17, 0.036, hinge.gain);
  rub(v, d, 245, 1.4, 0.14);
  thump(v, d, 710, 140, 0.19, 0.24);
  iron(v, d + 0.008, 3, 420, 1800, 0.10, 0.21);
  v.start();
  v.stopAt(v.t + d + 0.32);
  return v;
}, 'cue');

/** One pawl against a row of evenly spaced teeth. Invert the lift's smoothstep so the
 *  ticks speed up and slow down with the rails. A soft double catch seats the tray. */
const raise = guard(() => {
  const v = voice(0, 0.04);
  const d = VAULT.lift.duration;
  rub(v, d, 780, 3.5, 0.145);
  const pawl = glide(v, 'bandpass', 3, [[0, 1900], [d, 2650]]);
  v.loop(pawl);
  for (let tooth = 1; tooth < 13; tooth++) {
    const at = d * (0.5 - Math.sin(Math.asin(1 - 2 * tooth / 13) / 3));
    pawl.connect(blowAt(v, at, tooth % 3 ? 0.22 : 0.31, 0.047, v.out, 0.001));
  }
  iron(v, d - 0.055, 3, 950, 2700, 0.10, 0.14);
  thump(v, d, 620, 180, 0.14, 0.16);
  v.start();
  v.stopAt(v.t + d + 0.23);
  return v;
}, 'cue');

const cues = [
  [VAULT.cover.at, cover], [VAULT.dial, dial], [VAULT.door.at, open], [VAULT.lift.at, raise],
] as const;

export function vaultSounds() {
  let next = 0;
  const active: Sound[] = [];
  return {
    play(t: number) {
      while (next < cues.length && t >= cues[next][0]) {
        const [at, sound] = cues[next++];
        const playing = t - at < 0.2 && sound();
        if (playing) active.push(playing);
      }
    },
    stop() {
      for (const v of active) if (v.c.currentTime - v.t < 1.6) v.end(0.035);
    },
  };
}
