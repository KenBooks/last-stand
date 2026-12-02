// Hollis's hunt's sounds (issue #929; game/hollisQuest.ts), made of core/audio.ts's voices, noise alone and soft (from
// play: the sounds were "too loud against the music"): a lost page taken off the ground, and the circlet taken from
// Hollis's hand. Each -53 dB over its loudest half second (`lab sound parchment.pickup,parchment.taken`): about the
// game's softest cue (the denied knock, -54) and 12 dB under a bow's shot (-41); first made at -60, under every cue.
import { glide, grit, guard, swellAt, throttle, voice } from '../audio';

/** A page taken up: a dry rustle of old paper as it's lifted and folded, a crisp crinkle under it, nothing low. */
function pickup(): void {
  const v = voice(0, 0.15);
  // (the lift: a band of air brushing up through the paper's ring as the sheet comes off the ground)
  const lift = glide(v, 'bandpass', 2.2, [[0, 1800], [0.18, 3600], [0.32, 2600]]);
  v.loop(lift); lift.connect(swellAt(v, 0, 0.1, 0.075, 0.22));
  // (the crinkle: grains of bright noise, thinning as it's folded)
  grit(v, 18, 0.03, 0.32, 2200, 7000, 0.05);
  // (its fold: a softer, lower brush at the end)
  const fold = glide(v, 'bandpass', 1.6, [[0, 1300], [0.4, 900]]);
  v.loop(fold); fold.connect(swellAt(v, 0.24, 0.32, 0.045, 0.18));
  v.start(); v.stopAt(v.t + 0.7);
}

/** The circlet taken: metal lifted off cloth, a soft brush of velvet and a faint shimmer of air, no ring or note. */
function taken(): void {
  const v = voice(0.02, 0.35);
  const brush = glide(v, 'bandpass', 1.8, [[0, 900], [0.3, 1700]]);
  v.loop(brush); brush.connect(swellAt(v, 0, 0.15, 0.05, 0.35));
  const air = glide(v, 'bandpass', 3, [[0, 3500], [0.6, 6200], [1.2, 5200]]);
  v.loop(air); air.connect(swellAt(v, 0.1, 0.45, 0.035, 0.9));
  grit(v, 10, 0.05, 0.5, 4000, 9000, 0.02);
  v.start(); v.stopAt(v.t + 1.6);
}

/** a page taken, and the circlet taken from Hollis's hand */
export const parchmentSounds = {
  pickup: guard(() => { if (throttle('parchmentPickup', 150)) return; pickup(); }),
  taken: guard(() => { if (throttle('circletTaken', 500)) return; taken(); }),
};
