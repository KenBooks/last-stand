// A music track's part every way of playing it shares (core/music.ts): its level faded where it plays, through a gain
// node of its own (iOS ignores an audio element's volume), where it was left, and what it does for the lab. How its
// samples come and are played is its kind's: streamed in chunks (`musicStream.ts`), or the whole MP3 decoded (below:
// the fallback where the browser can't decode Opus).
import { musicOutput } from './audio';
import { musicBytes } from './musicBytes';
import { TRACKS, type Fade, type TrackId } from '../data/music';

/** the music's level under the effects' */
export const MUSIC_LEVEL = 0.32;

/** What a track does now (for the lab's `music`). */
export interface TrackShown {
  id: TrackId;
  /** progress of the fade from silence to full (0 to 1) */
  level: number;
  playing: boolean;
  /** where in it it plays (s), or was left */
  at: number;
  /** whether what it needs to start where it was left is decoded */
  decoded: boolean;
  /** each decoded buffer its sources play, and where in the track it stands */
  pieces: ReadonlyMap<AudioBuffer, Piece>;
  /** the node it's heard through (none until it's first decoded) */
  output: GainNode | null;
}

/** A decoded buffer of a track: the track's time of its first sample, and the span of the track it's played for (s;
 *  a chunk's pad either side of it is only crossfaded through). */
export interface Piece {
  origin: number;
  from: number;
  to: number;
}

/** A track: its samples ready once wanted, playing while it's heard, faded on its own. */
export abstract class Track {
  /** progress of the fade from silence to full (0 to 1) */
  level = 0;
  private equalPower = false;
  /** where in it it was left (s) */
  protected offset = 0;
  protected gain: GainNode | null = null;
  /** how it fades where it last played */
  private fade: Fade | null = null;

  constructor(readonly id: TrackId) {}

  abstract get playing(): boolean;
  /** Whether it can start where it was left now. */
  abstract get decoded(): boolean;
  /** Its samples asked for (where it was left and a little ahead), if they aren't already. */
  abstract load(ctx: BaseAudioContext): void;
  /** Where it is now (s), looping round its loop; stopped, where it was left. */
  abstract position(ctx: BaseAudioContext): number;
  /** Stopped where it is, to play on from there. */
  abstract stop(ctx: BaseAudioContext): void;
  /** Its buffers, and where each stands in the track (for the lab). */
  abstract pieces(): ReadonlyMap<AudioBuffer, Piece>;
  /** Started at `from` (s), heard through `output`. */
  protected abstract play(ctx: BaseAudioContext, from: number, output: GainNode): void;
  /** Its decoded samples let go. */
  protected abstract letGo(): void;

  /** A frame: faded towards heard while `wanted` (`fade` the way it fades there), out to silence otherwise. It comes
   *  back where it was left (silent, or in a hidden tab): from its top only once it was let go (`release`). */
  step(ctx: BaseAudioContext, dt: number, wanted: boolean, fade: Fade, crossfade = 0): void {
    if (wanted) this.fade = fade;
    if (!this.fade || (!this.playing && !this.decoded)) return;
    if (wanted && !this.playing && !document.hidden) this.play(ctx, this.offset, this.gainOf(ctx));
    // The same sine curve in opposite directions keeps the pair at equal power. A reversal mid-fade
    // must keep the curve it started on or the gain jumps when the hero turns around.
    if (this.level === 0 || this.level === 1) this.equalPower = crossfade > 0;
    const step = dt / (crossfade || (wanted ? this.fade.in : this.fade.out));
    this.level = Math.max(0, Math.min(1, this.level + (wanted ? step : -step)));
    const gain = this.equalPower ? Math.sin(this.level * Math.PI / 2) : this.level * this.level;
    if (this.gain) this.gain.gain.value = MUSIC_LEVEL * (TRACKS[this.id].gain ?? 1) * gain;
    if (this.level === 0) this.stop(ctx);
  }

  /** What it does now (for the lab). */
  shown(ctx: BaseAudioContext | null): TrackShown {
    const at = ctx ? this.position(ctx) : this.offset;
    return {
      id: this.id, level: this.level, playing: this.playing, at, decoded: this.decoded, pieces: this.pieces(),
      output: this.gain,
    };
  }

  /** Its decoded samples let go once it's silent and not wanted soon (a minute of music is 20 MB of them): wanted
   *  again, it starts from its top. */
  release(ctx: BaseAudioContext): void {
    if (this.level > 0) return;
    this.stop(ctx);
    this.gain?.disconnect();
    this.gain = null;
    this.fade = null;
    this.offset = 0;
    this.letGo();
  }

  /** Where it plays from next (s), stopped (for the lab: a lap's seam reached without a minute's wait). */
  leftAt(ctx: BaseAudioContext, at: number): void {
    this.stop(ctx);
    this.offset = at;
  }

  /** Stopped, silenced and let go for good (another kind of track plays it from now on). */
  dispose(ctx: BaseAudioContext): void {
    this.level = 0;
    this.release(ctx);
  }

  /** Its gain node, made once it first plays. */
  private gainOf(ctx: BaseAudioContext): GainNode {
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(musicOutput() ?? ctx.destination);
    }
    return this.gain;
  }

  /** `at` (s) brought back round the track's loop. */
  protected wrapped(at: number): number {
    const [start, end] = TRACKS[this.id].loop;
    return at < end ? at : start + ((at - start) % (end - start));
  }
}

/** A track fetched whole and decoded, looped by a buffer source over its loop: seamless whatever delay a decoder
 *  leaves at the file's start (an audio element's own loop left a gap of the MP3's padding). Played where the browser
 *  can't decode Opus. */
export class WholeTrack extends Track {
  private buffer: AudioBuffer | null = null;
  private loading = false;
  private source: AudioBufferSourceNode | null = null;
  /** the context's time it was started from `offset` */
  private startedAt = 0;

  constructor(id: TrackId, private readonly url: string) {
    super(id);
  }

  get playing(): boolean { return this.source !== null; }
  get decoded(): boolean { return this.buffer !== null; }

  load(ctx: BaseAudioContext): void {
    if (this.buffer || this.loading) return;
    this.loading = true;
    void this.fetched(ctx);
  }

  private async fetched(ctx: BaseAudioContext): Promise<void> {
    try {
      // (fetched once a page: musicBytes.ts)
      const data = await musicBytes(this.url);
      this.buffer = await ctx.decodeAudioData(data);
    } catch {
      // no music, the game plays on without it
    } finally {
      this.loading = false;
    }
  }

  position(ctx: BaseAudioContext): number {
    if (!this.source) return this.offset;
    const at = this.offset + ctx.currentTime - this.startedAt;
    return TRACKS[this.id].once ? Math.min(at, this.buffer?.duration ?? at) : this.wrapped(at);
  }

  protected play(ctx: BaseAudioContext, from: number, output: GainNode): void {
    if (!this.buffer) return;
    const [start, end] = TRACKS[this.id].loop;
    this.source = ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.loop = !TRACKS[this.id].once;
    this.source.loopStart = start;
    this.source.loopEnd = end;
    this.source.connect(output);
    this.source.start(0, from);
    this.offset = from;
    this.startedAt = ctx.currentTime;
  }

  stop(ctx: BaseAudioContext): void {
    if (!this.source) return;
    this.offset = this.position(ctx);
    this.source.stop();
    this.source.disconnect();
    this.source = null;
  }

  pieces(): ReadonlyMap<AudioBuffer, Piece> {
    if (!this.buffer) return new Map();
    return new Map([[this.buffer, { origin: 0, from: 0, to: this.buffer.duration }]]);
  }

  protected letGo(): void {
    if (!this.loading) this.buffer = null;
  }
}
