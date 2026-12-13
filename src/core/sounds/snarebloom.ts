// The ranger's Snarebloom Arrow's sounds (combat/skills/snarebloom.ts), made of core/audio.ts's voices: a skill's own
// sounds go in a file of their own here, so a PR adding one touches no shared file.
import { sprout } from './ranger';
import { crack, glide, grit, guard, rumble, swellAt, throttle, voice, whump } from '../audio';

/** The seed head bursting where the arrow lands: a wet pop, earth thrown up, then the vines tearing up out of the
 *  ground in a rush of creaking wood and rustling leaves. */
function bloom(): void {
  const v = voice(0, 0.4);
  sprout(v);
  whump(v, 0, 0.5, 0.25);
  crack(v, 0, 0.18, v.out, 1600);
  grit(v, 14, 0.02, 0.35, 700, 2600, 0.07);
  // (the creak: a narrow band sliding down as the stems bend over)
  const creak = glide(v, 'bandpass', 14, [[0.05, 620], [0.35, 340], [0.7, 260]]);
  v.loop(creak); creak.connect(swellAt(v, 0.05, 0.2, 0.09, 0.5));
  // (the leaves: a high rustle under it)
  grit(v, 26, 0.08, 0.6, 3200, 7000, 0.025);
  rumble(v, 0.04, 0.18, 0.5);
  v.start(); v.stopAt(v.t + 1.1);
}

/** Vines letting go of what they held: a dry tearing as they wither. */
function wither(): void {
  const v = voice(0.02, 0.3);
  grit(v, 12, 0, 0.3, 1800, 5200, 0.03);
  crack(v, 0.06, 0.06, v.out, 2800);
  v.start(); v.stopAt(v.t + 0.5);
}

/** the bloom where the arrow lands, and its vines withering away */
export const snarebloomSounds = {
  bloom: guard(() => { if (throttle('snarebloom', 120)) return; bloom(); }),
  wither: guard(() => { if (throttle('snarebloomWither', 250)) return; wither(); }),
};
