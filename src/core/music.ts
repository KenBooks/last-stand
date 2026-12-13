// Music: each biome's tracks (data/music.ts, `BiomeDef.music`), one in its lobby and between its runs' waves, and one
// through each wave's fight. Every track is streamed in chunks as it plays (`musicStream.ts`: a player downloads what
// he hears and a little ahead), or, where the browser can't decode Opus (Safari before 17.4), fetched whole as an MP3
// and looped (`WholeTrack`): the MP3s are fetched there alone. Each is faded by a gain node of its own (iOS ignores an
// audio element's volume), through the sound effects' WebAudio context, so it starts with the first user gesture that
// resumes it. Two cross as the music changes: the one going fades out as the next fades in where it was left (a run's
// battle track on from wave to wave), from its top once it was let go (a new run's first wave, a biome switched to).
import { audioContext } from './audio';
import { SHOP, TRACKS, type Fade, type TrackId } from '../data/music';
import { Track, WholeTrack, type TrackShown } from './musicTrack';
import { StreamedTrack, chunksOf } from './musicStream';
import quietBeginnings from '../audio/music/quiet-beginnings.mp3?url';
import shadowedDusk from '../audio/music/shadowed-dusk.mp3?url';
import sunlitBattle from '../audio/music/sunlit-battle.mp3?url';
import cryptMotif from '../audio/music/crypt-motif.mp3?url';
import merchantsCozySatchel from '../audio/music/merchants-cozy-satchel.mp3?url';
import caveShaft from '../audio/music/cave-shaft-of-light.mp3?url';
import caveSiege from '../audio/music/cave-iron-crown-siege.mp3?url';
import ruinsAwakening from '../audio/music/ruins-awakening.mp3?url';
import chamberAwakening from '../audio/music/chamber-awakening.mp3?url';
import ruinsWaiting from '../audio/music/ruins-waiting.mp3?url';

/** the music's level under the effects' */
export const MUSIC_LEVEL = 0.32;
const LEVEL = MUSIC_LEVEL;
const URLS: Record<TrackId, string> = {
  'quiet-beginnings': quietBeginnings, 'shadowed-dusk': shadowedDusk, 'sunlit-battle': sunlitBattle,
  'crypt-motif': cryptMotif, 'cave-shaft-of-light': caveShaft, 'cave-iron-crown-siege': caveSiege,
  'ruins-awakening': ruinsAwakening, 'chamber-awakening': chamberAwakening, 'ruins-waiting': ruinsWaiting,
  'merchants-cozy-satchel': merchantsCozySatchel,
};
const IDS = Object.keys(TRACKS) as TrackId[];

/** What the music should be now: the track that plays (none: silence), how it fades in and out where it plays,
 *  and the tracks to keep ready (a run's battle track from its start, so its first wave doesn't wait for it). */
export interface MusicWanted {
  track: TrackId | null;
  fade: Fade;
  ready: TrackId[];
}

/** A track: decoded once wanted, playing while it's heard, faded on its own. */
class Track {
  buffer: AudioBuffer | null = null;
  private loading = false;
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  /** how loud it is now (0 to 1, eased: heard as its square) */
  level = 0;
  /** how it fades where it last played */
  private fade: Fade | null = null;
  /** where in it it was left (s), and the context's time it was started from there */
  private offset = 0;
  private startedAt = 0;

  constructor(readonly id: TrackId) {}

  get playing(): boolean { return this.source !== null; }

  /** Fetched and decoded (fetched whole: it plays from the service worker's cache everywhere). */
  async load(ctx: AudioContext): Promise<void> {
    if (this.buffer || this.loading) return;
    this.loading = true;
    try {
      const data = await (await fetch(URLS[this.id])).arrayBuffer();
      this.buffer = await ctx.decodeAudioData(data);
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(musicOutput() ?? ctx.destination);
    } catch {
      // no music, the game plays on without it
    } finally {
      this.loading = false;
    }
  }

  /** Where it is now (s), looping round its loop; stopped, where it was left. */
  position(ctx: AudioContext): number {
    if (!this.source) return this.offset;
    const [start, end] = TRACKS[this.id].loop;
    const at = this.offset + ctx.currentTime - this.startedAt;
    if (TRACKS[this.id].once) return Math.min(at, this.buffer?.duration ?? at);
    return at < end ? at : start + ((at - start) % (end - start));
  }

  private play(ctx: AudioContext, from: number): void {
    if (!this.buffer || !this.gain || this.source) return;
    const [start, end] = TRACKS[this.id].loop;
    this.source = ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.loop = !TRACKS[this.id].once;
    this.source.loopStart = start;
    this.source.loopEnd = end;
    this.source.connect(this.gain);
    this.source.start(0, from);
    this.offset = from;
    this.startedAt = ctx.currentTime;
  }

  /** Stopped where it is, to play on from there. */
  stop(ctx: AudioContext): void {
    if (!this.source) return;
    this.offset = this.position(ctx);
    this.source.stop();
    this.source.disconnect();
    this.source = null;
  }

  /** A frame: faded towards heard while `wanted` (`fade` the way it fades there), out to silence otherwise. It comes
   *  back where it was left (silent, or in a hidden tab): from its top only once it was let go (`release`). */
  step(ctx: AudioContext, dt: number, wanted: boolean, fade: Fade): void {
    if (wanted) this.fade = fade;
    if (!this.buffer || !this.fade) return;
    if (wanted && !this.source && !document.hidden) this.play(ctx, this.offset);
    const step = dt / (wanted ? this.fade.in : this.fade.out);
    this.level = Math.max(0, Math.min(1, this.level + (wanted ? step : -step)));
    if (this.gain) this.gain.gain.value = LEVEL * (TRACKS[this.id].gain ?? 1) * this.level * this.level;
    if (this.level === 0) this.stop(ctx);
  }

  /** Cued from its top (a cutscene's start): stopped, to play from 0 as it's next wanted, heard at once. */
  cue(ctx: AudioContext): void {
    this.stop(ctx);
    this.offset = 0;
    this.level = this.buffer ? 1 : 0;
  }

  /** What it does now (for the lab). */
  shown(ctx: AudioContext | null): TrackShown {
    const at = ctx ? this.position(ctx) : this.offset;
    return { id: this.id, level: this.level, playing: this.playing, at, buffer: this.buffer, output: this.gain };
  }

  /** Its decoded samples let go (a minute of music is 20 MB of them), once it's silent and not wanted soon: wanted
   *  again, it starts from its top. */
  release(ctx: AudioContext): void {
    if (this.level > 0 || this.loading) return;
    this.stop(ctx);
    this.gain?.disconnect();
    this.gain = null;
    this.buffer = null;
    this.fade = null;
    this.offset = 0;
  }
}

const tracks = Object.fromEntries(
  (Object.keys(TRACKS) as TrackId[]).map((id) => [id, new Track(id)]),
) as Record<TrackId, Track>;
/** whether the context was asked to start before a gesture */
let asked = false;

/** `id`'s track: streamed where the browser decodes its chunks, else whole. */
function trackOf(id: TrackId): Track {
  let track = tracks.get(id);
  if (!track) {
    const chunks = streamed ? chunksOf(id) : null;
    track = chunks ? new StreamedTrack(id, chunks, undecodable) : new WholeTrack(id, URLS[id]);
    tracks.set(id, track);
  }
  return track;
}

/** A chunk this browser can't decode: every track played whole from now on. */
function undecodable(): void {
  if (!streamed) return;
  streamed = false;
  const ctx = audioContext();
  for (const track of tracks.values()) if (ctx) track.dispose(ctx);
  tracks.clear();
}

/** The music made to follow `wanted`, called every frame. */
export function updateMusic(dt: number, wanted: MusicWanted): void {
  const ctx = audioContext();
  if (!ctx) return;
  // (asked for and asked to start as it's wanted: a browser lets sound start before the page's first click or key
  // only where it allows autoplay, as Chrome does on a site visited often or an installed app; elsewhere it starts
  // with that first gesture, its start already decoded)
  for (const id of wanted.ready) trackOf(id).load(ctx);
  const incoming = wanted.track && trackOf(wanted.track);
  if (incoming) incoming.load(ctx);
  if (ctx.state !== 'running') {
    if (wanted.track && !asked) void ctx.resume().catch(() => undefined);
    asked = true;
    return;
  }
  // Leave the outgoing music running until the other side of the door can actually play.
  const crossing = wanted.track === SHOP.track || (tracks.get(SHOP.track)?.level ?? 0) > 0;
  if (crossing && incoming && !incoming.decoded && !incoming.playing) return;
  for (const id of IDS) {
    const track = trackOf(id);
    track.step(ctx, dt, id === wanted.track, wanted.fade, crossing ? SHOP.crossfade : 0);
    if (id !== wanted.track && !wanted.ready.includes(id)) track.release(ctx);
  }
}

/** A track cued from its top (a cutscene's: `TrackDef.once`), heard at once as it's next wanted. */
export function cueMusic(id: TrackId): void {
  const ctx = audioContext();
  if (ctx) tracks[id].cue(ctx);
}

/** Whether a track is decoded and the music can be heard (a cutscene starts with its track only then). */
export function musicReady(id: TrackId): boolean {
  const ctx = audioContext();
  return !!ctx && ctx.state === 'running' && tracks[id].buffer !== null;
}

/** Where a track plays now on the music's clock (s), or null while it isn't playing: a cutscene cut to it follows
 *  it, so its shots fall on the music's beats whatever the frames do. */
export function musicClock(id: TrackId): number | null {
  const ctx = audioContext();
  return ctx && tracks[id].playing ? tracks[id].position(ctx) : null;
}

/** What a track does now (for the lab's `music`). */
export interface TrackShown {
  id: TrackId;
  /** how loud it is (0 to 1, heard as its square) */
  level: number;
  playing: boolean;
  /** where in it it plays (s), or was left */
  at: number;
  /** its decoded samples, and the node it's heard through (none until it's decoded) */
  buffer: AudioBuffer | null;
  output: GainNode | null;
}

/** What each track does now (for the lab's `music`). */
export function musicShown(): TrackShown[] {
  const ctx = audioContext();
  return IDS.map((id) => trackOf(id).shown(ctx));
}

/** Whether the tracks are streamed in chunks here (for the lab's `music`). */
export function musicStreamed(): boolean {
  return streamed;
}

// music left playing in a background tab stays quiet (the frames stop there, and with them the fades); it plays on
// from where it was when the tab comes back
document.addEventListener('visibilitychange', () => {
  const ctx = audioContext();
  if (!ctx || !document.hidden) return;
  for (const track of tracks.values()) track.stop(ctx);
});
