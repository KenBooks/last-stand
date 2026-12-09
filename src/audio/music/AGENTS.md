# `src/audio/music`

The music's tracks, one for each biome's lobby (and between its runs' waves) and one for its waves' fights, played by `core/music.ts` (the Music note in `docs/agents/audio.md`) where `data/music.ts` says each loops. `tools/music/README.md` says how each was cut from its piece.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- `merchants-cozy-satchel.mp3` plays for the whole visit to Odo's Wares. Use the hero's room, since talking,
  trading and looking around are all part of the same visit. The village track stays ready to resume outside.
  Keep the file at the usual level and the quieter shop mix in `TRACKS` so it applies to both formats.

- **Never edit a track by hand.** Each is made by `npm run music -- make` from its piece, which prints where it loops; that loop goes in `TRACKS` (`data/music.ts`), to the last digit, every time a track is made again. `make` writes its chunks too: a folder of the track's name beside it (`<id>/<id>.NN.webm`, 3 s of Opus each, and `chunks.json`, where each one stands), which the game streams; the MP3 is fetched only where a browser can't decode Opus.
- **The pieces aren't committed.** They are WAVs the owner keeps; any in the repo's root are waiting to be made into tracks: leave them untracked.
- The tracks are MP3s at 44.1 kHz, LAME's VBR quality 5 (about 110 kbps), within a dB of each other (`npm run music -- levels`); keep a new one the same. Their chunks are Opus at 48 kHz, a 32 kbps target (about 44 kbps as coded, 1.84 MB for the four where the MP3s are 4.94): neither is in the install's precache (`scripts/pwa.ts`), each kept once fetched.
- **`npm run check:music` holds every track to how `make` packages it, on every PR** (`tools/music/check.ts`, under a second, its files and headers alone: no decoding, no ffmpeg). How a track sounds is the owner's ear and `make`'s, `seam`'s, `joins`'s and `lab musicstream`'s checks, never the gate's; what a person can't see by listening is its job. Its rules (`npm run check:music -- --rules`), each a finding naming the file:
  - `tracks`: every id in `TRACKS` has its `<id>.mp3` and its `<id>/chunks.json`.
  - `files`: this folder holds the tracks' MP3s, their folders and the chunks each `chunks.json` lays out (`<id>.NN.webm`, from `00`), and these notes: nothing else. A chunk missing isn't heard as a fault: the game plays that track from its MP3 (`chunksOf`, `core/musicStream.ts`), the whole of it downloaded.
  - `pieces`: no WAV, FLAC or AIFF is committed anywhere in the repository.
  - `layout`: `chunks.json` is `make`'s layout to the frame (`layOut`, `tools/music/chunks.ts`): 48 kHz, a pad of 0.1 s, a fade of 0.02 s, the intro and the loop each cut into equal chunks of 3 s at most, the loop's two ends joins.
  - `loop`: its loop is `TRACKS`' at 48 kHz, its start to the frame and its end within the 4 frames `make` moves it to line up.
  - `opus`, `opus-rate`: every chunk is WebM of one Opus track, 48 kHz, stereo; a track's chunks average 24 to 64 kbps (the 32 kbps target codes at 35 to 50 on this music), none over 80.
  - `mp3`, `mp3-rate`: the MP3 is MPEG-1 Layer III, 44.1 kHz, stereo, VBR with its Xing tag and the encoder's delay and padding (what lets a browser trim them, and the loop points hold), averaging 64 to 160 kbps (quality 5 made 103 to 144 on the shipped five; the tag ffmpeg writes doesn't say the quality).
  - `mp3-length`: it plays its loop's end and 0.5 s more (`make`'s 1 s tail past the crossfade less the decoder's lead), within 2 ms: an MP3 made with another loop than `TRACKS`' fails, as does one whose chunks run past its end. (Merchant's Cozy Satchel's, #1452, is 0.7 ms longer than its loop says, its seam clean: a make with another ffmpeg.)
  - `docs`, `lab`: `tools/music/README.md`'s table has a row for every track with its loop as `TRACKS` has it, and `lab musicstream`'s `--tracks` choices name it.
  Each rule has its canary in `tools/music/test/check.test.ts` (`npm run music:test`, also in the PR checks): a fault planted in a copy of a shipped track, which it must name. There's no budget for all the music together: it streams, a few chunks ahead, and none of it is precached, so the rates bound what a player downloads.
- The tracks are MP3s at 44.1 kHz, LAME's VBR quality 5 (about 110 kbps), within a dB of each other (`npm run music -- levels`); keep a new one the same.
- The Trials' two (`cave-`) play below the village alone (`game/caveMusic.ts`, `CAVE` in `data/music.ts`): fetched on the first way down, never precached (the worker's `OPTIONAL`, `scripts/pwa.ts`), and read by `lab trialfight` (unfetched in the village, each heard where it plays), not by `lab music`.
- A new track needs its id and loop in `TRACKS`, its import in `core/music.ts`'s `URLS`, a biome's `music` that plays it, its place in `lab music`'s `EXPECTED` (`tools/lab/page/music.ts`, where a biome plays it) and in `lab musicstream`'s `WHOLE` and `--tracks`, and its row in `tools/music/README.md`'s table (`check:music` holds the last two); its chunks are found by their folder (`core/musicStream.ts`). Check them with `npm run lab -- musicstream --canary`, and the MP3s as a browser without Opus plays them with `npm run lab -- music --no-opus`.
