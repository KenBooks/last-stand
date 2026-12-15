// The game's music (src/audio/music/, each made from its piece by tools/music): where each track loops, and how the
// music fades where it plays. Which track plays where is each biome's (`BiomeDef.music`): one in its lobby and
// between its runs' waves, and one through each wave's fight.

export type TrackId = 'quiet-beginnings' | 'shadowed-dusk' | 'sunlit-battle' | 'crypt-motif' | 'merchants-cozy-satchel';

/** Music heard inside Odo's Wares, with the village waiting at the door. */
export const SHOP = { track: 'merchants-cozy-satchel', crossfade: 2 } as const;

export interface TrackDef {
  /** linear gain before the player's Music and Master settings */
  gain?: number;
  /** where it loops (s): from just past the crossfade into the loop to as far past where the music comes back
   *  (`npm run music -- make` says both), so both sides of the seam are the same samples of the piece, whatever
   *  delay a browser's decoder leaves at the file's start (up to half a second) */
  loop: [number, number];
}

export const TRACKS: Record<TrackId, TrackDef> = {
  // The flute comes forward over the plucked strings. Keep the shop about 3 dB under the village mix.
  'merchants-cozy-satchel': { loop: [4.301088, 172.300363], gain: 0.7 },
  // (one 70 s period of the piece, from its first beat to where its start comes back: it played it again)
  'quiet-beginnings': { loop: [3.315601, 73.317959] },
  // (an intro, then a section of 104 beats that came back twice: the intro once, the section looped)
  'shadowed-dusk': { loop: [28.311882, 75.58771] },
  // (looped from 9.5 s back from where the music comes back to sound so, 67.9 s on; its ending cut)
  'sunlit-battle': { loop: [11.959229, 79.839864] },
  // (nothing in it comes back: looped whole, from its last downbeat before its fade to its first)
  'crypt-motif': { loop: [2.711882, 106.693741] },
};

/** A track's chunks, as `npm run music -- make` lays them out (`src/audio/music/<id>/chunks.json`, the chunks beside
 *  it): Opus in WebM at `rate`, each holding its span of the track and `pad` frames of the music either side, which
 *  the player crossfades `fade` frames of at each join, centred on it. */
export interface ChunkManifest {
  rate: number;
  pad: number;
  fade: number;
  /** the loop's first frame and the frame past its last, each a join (`TRACKS`' loop, lined up to the sample) */
  loop: [number, number];
  /** each chunk's span [from, to) in the track's frames, in playing order: the intro's, then the loop's */
  chunks: [number, number][];
}

/** how the music fades where it plays (s): in from silence, and out to it */
export interface Fade {
  in: number;
  out: number;
}

export const FADES = {
  /** a lobby's, faded in as the lobby is entered and as a wave is won, and out as a wave's fight starts */
  lobby: { in: 3, out: 1.2 },
  /** a run's, in as a wave's fight starts and out once it's won (on where it was left at the next wave's) */
  battle: { in: 1, out: 2.5 },
} satisfies Record<string, Fade>;
