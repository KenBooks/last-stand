// A loop of a piece made into the track the game plays: the piece from its start up to where the music comes back
// (the loop's end), a crossfade from what plays there into what played at the loop's start, then a little more of
// that. The game loops it from just past the crossfade (`loopStart`) to as far past the loop's end (`loopEnd`), so
// both sides of the seam are the same samples of the piece, and it's exact whatever delay a decoder adds at the file's
// start, up to `LEAD`.
import { Audio } from './audio.ts';

/** how far past the crossfade the loop's points are (s): the most delay a decoder may add at the file's start, and how
 *  much of the loop's start follows the crossfade in the file (s), more than that */
export const LEAD = 0.5;
const TAIL = 1.0;
/** waveforms this alike are the same samples, crossfaded straight (a sum of the same keeps its level); others with
 *  equal power (a sum of two unlike keeps it so) */
const SAME = 0.9;

/** The track's samples, and where the game loops it (s). */
export interface Track {
  audio: Audio;
  loopStart: number;
  loopEnd: number;
}

/** `leaving` faded out as `coming` fades in (float64, as numpy's sum of float32 and its float64 ramp), as float32. */
export function crossfade(leaving: Float32Array, coming: Float32Array, same: boolean): Float32Array {
  const length = leaving.length;
  const blend = new Float32Array(length);
  const step = 1 / length;
  for (let index = 0; index < length; index++) {
    const ramp = index * step;
    const angle = (ramp * Math.PI) / 2;
    if (same) blend[index] = leaving[index] * (1 - ramp) + coming[index] * ramp;
    else blend[index] = leaving[index] * Math.cos(angle) + coming[index] * Math.sin(angle);
  }
  return blend;
}

/** The track looping the piece from `start` to `end` (s), crossfaded over `fade` s, its ends' waveforms `waveform`
 *  alike. */
export function makeTrack(audio: Audio, start: number, end: number, fade: number, waveform: number): Track {
  const first = audio.at(start);
  const back = audio.at(end);
  const length = audio.at(fade);
  const tail = audio.at(TAIL);
  if (back + length > audio.length) {
    throw new Error(`the piece ends ${fade} s of crossfade after ${end.toFixed(3)} s: loop back earlier`);
  }
  if (first + length + audio.at(LEAD) >= back) throw new Error('the loop is shorter than its crossfade');
  const channels = audio.channels.map((samples) => {
    const blend = crossfade(samples.subarray(back, back + length), samples.subarray(first, first + length),
      waveform >= SAME);
    const after = samples.subarray(first + length, first + length + tail);
    const track = new Float32Array(back + blend.length + after.length);
    track.set(samples.subarray(0, back));
    track.set(blend, back);
    track.set(after, back + blend.length);
    return track;
  });
  return { audio: new Audio(channels, audio.rate), loopStart: start + fade + LEAD, loopEnd: end + fade + LEAD };
}
