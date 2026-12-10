// Colossus Form's sounds (combat/colossusState.ts): the form rising over him and its breaking at the end are the
// owner's own recordings (`src/audio/sfx/`, cut by `npm run music -- sfx`), fetched the first time a hero has the
// skill (`core/clips.ts`), and till they're in, made of core/audio.ts's voices as his steps and slams are: stone and
// earth, no pitch. Quiet against the music: a step comes every 0.7 s at most and must not tire the ear. Every game
// plays them for its own hero and its partners' as it plays the form.
import castUrl from '../../audio/sfx/sfx-colossus-cast.mp3?url&no-inline';
import breakUrl from '../../audio/sfx/sfx-colossus-break.mp3?url&no-inline';
import { crack, drive, glide, grit, guard, playClip, rumble, swellAt, throttle, thump, voice, whump } from '../audio';
import { Clip } from '../clips';
import { on } from '../../events';
import { G } from '../../state';

/** the owner's clips, each fetched once a hero has the skill */
export const COLOSSUS_CLIPS = { cast: new Clip(castUrl), break: new Clip(breakUrl) };
/** each clip's level: its loudest half second within 1 dB of the game's own sound of its kind, rendered by `lab
 *  sound` (`colossus`, the roar with the settle on it, against the procedural rise's, -20.9 dB, read -20.0 with the settle; `colossusBreak`
 *  against the procedural crumble's, -26.3, read -25.5, alone with `--clips=false`: after the rise the clips are in) */
const GAIN = { cast: 0.4, break: 0.43 };
/** the faults `lab colossus --canary=sounds` plants: the break played late (s), the cast played twice */
export const COLOSSUS_CLIP_FAULTS = { late: 0, castTwice: false };

/** Every clip asked for, once a hero has the skill: bound on a key, a wave with it, or the form seen. */
export function wantColossusClips(): void {
  for (const clip of Object.values(COLOSSUS_CLIPS)) void clip.want();
}
const hasColossus = (): boolean => G.players.some((p) => !!p.loadout && Object.values(p.loadout).includes('colossusForm'));
on('skillBound', () => { if (hasColossus()) wantColossusClips(); });
on('waveStarted', () => { if (hasColossus()) wantColossusClips(); });

// ---- the stand-ins, played till the clips are in ----

/** The form rising over him: a deep roar of grinding stone swelling up through half a second (slabs dragged over each
 *  other); its settle as the last plate slams home is `settle`, on the frame he's grown. */
function rise(): void {
  const v = voice(0.05, 0.5);
  // (the grinding: a low band dragged up as the slabs climb him, driven rough)
  const grind = glide(v, 'bandpass', 2.4, [[0, 140], [0.35, 420], [0.6, 260], [0.9, 120]]);
  v.loop(grind); grind.connect(drive(4)).connect(swellAt(v, 0, 0.4, 0.22, 0.5));
  // (the roar under it: a chest of noise kept low)
  const chest = glide(v, 'lowpass', 0.9, [[0, 120], [0.3, 380], [0.9, 160]]);
  v.loop(chest); chest.connect(drive(5)).connect(swellAt(v, 0.05, 0.45, 0.2, 0.6));
  grit(v, 18, 0.05, 0.5, 300, 1600, 0.06);
  v.start(); v.stopAt(v.t + 0.9);
}

/** The last plate slamming home as he's grown: a heavy settle and the ground answering. */
function settle(): void {
  const v = voice(0, 0.5);
  whump(v, 0, 0.55, 0.7);
  thump(v, 0, 600, 60, 0.45, 0.8, v.out, 4);
  rumble(v, 0.02, 0.3, 1.3);
  v.start(); v.stopAt(v.t + 1.5);
}

/** A giant's step: a dull thud of weight into the earth, a little grit thrown up. */
function step(): void {
  const v = voice(0, 0.25);
  whump(v, 0, 0.34, 0.4);
  thump(v, 0, 420, 50, 0.3, 0.45, v.out, 3.5);
  grit(v, 5, 0.02, 0.2, 250, 1100, 0.04);
  v.start(); v.stopAt(v.t + 0.7);
}

/** A slam into the floor: the crack of it, the earth's weight, the floor answering and stones falling back. */
function slam(): void {
  const v = voice(0, 0.4);
  crack(v, 0, 0.22, v.out, 1800);
  whump(v, 0, 0.6, 0.7);
  thump(v, 0, 800, 70, 0.45, 0.8, v.out, 4.5);
  rumble(v, 0.03, 0.26, 1.1);
  grit(v, 10, 0.12, 0.5, 250, 1400, 0.12);
  v.start(); v.stopAt(v.t + 1.5);
}

/** The form falling off him: stone cracking apart, slabs and grit pouring down, dust settling. */
function crumble(): void {
  const v = voice(0.02, 0.45);
  crack(v, 0, 0.16, v.out, 2200);
  crack(v, 0.12, 0.12, v.out, 1500);
  grit(v, 28, 0.05, 0.9, 200, 2200, 0.14);
  const pour = glide(v, 'bandpass', 1.2, [[0, 900], [0.5, 500], [1.1, 260]]);
  v.loop(pour); pour.connect(swellAt(v, 0.05, 0.25, 0.08, 0.8));
  whump(v, 0.3, 0.35, 0.6);
  rumble(v, 0.32, 0.18, 0.9);
  v.start(); v.stopAt(v.t + 1.8);
}

// ---- the form's sounds ----

/** the form rising (its roar swelling to its height as he's grown, 0.5 s in), the settle on the frame he's grown, a
 *  step, a slam, and the shell breaking (its first crack its first sample) */
export const colossusSounds = {
  rise: guard(() => {
    wantColossusClips();
    const clip = COLOSSUS_CLIPS.cast.buffer;
    if (!clip) { rise(); return; }
    playClip(clip, { gain: GAIN.cast });
    if (COLOSSUS_CLIP_FAULTS.castTwice) playClip(clip, { gain: GAIN.cast, delay: 0.25 });
  }, 'cue'),
  settle: guard(() => { if (throttle('colossusSettle', 300)) return; settle(); }),
  step: guard(() => { if (throttle('colossusStep', 300)) return; step(); }),
  slam: guard(() => { if (throttle('colossusSlam', 150)) return; slam(); }),
  crumble: guard(() => {
    const clip = COLOSSUS_CLIPS.break.buffer;
    if (clip) playClip(clip, { gain: GAIN.break, delay: COLOSSUS_CLIP_FAULTS.late }); else crumble();
  }, 'cue'),
};
