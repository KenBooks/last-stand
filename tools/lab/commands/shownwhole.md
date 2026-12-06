# `lab shownwhole`

What a player does in the village leaves nothing out of a frame. A draw whose pipeline is still compiling is left
out of its frame (`src/engine/pipelinesAside.ts`), the sky's pale clear in its place, so a player sees a white or
half-built scene filling in. From the owner, at Very low in the yard on #1217's preview: "when I opened the bag... I
saw a white screen, then it slowly started populating, the only thing I did is opened the inventory", then "bag
opening and screen blanking could be coincidence, it could be just a random event on startup".

It does in turn, on the square and in the yard: the bag opened and shut by I, the window gone full screen as I
opens the bag (a visit's first gesture makes the page full screen), full screen left with the bag open, the map by
M, the pause menu by Escape. After each it steps the page, the browser let go between frames, and counts each
frame's draws left out (`PIPELINES.unready`) and the pipelines first asked for in play (`PIPELINES.late`) until
nothing compiles, no switch waits and six frames more are whole; the first frames that leave any out are pictured.
Any draw left out is a problem.

- `--boot verylow` (or any level) and `--boot-resolution 0.25`: the page booted as a player who saved them. Run it at
  the level of the report: each level has its own making of the scene's pipelines (`lab levelswitch`'s entry).
- `--screen 1910x947@1`: a browser's tab on a 1080p screen, the report's.
- `--return`: the page opened again as a return (`node/asReturn.mjs`), the bag opened in its lobby's first second
  and watched till nothing is left to warm or build behind the lobby. Its first line says what was left to warm
  there: with nothing left, it measured a lobby already warm.
- `--probe verylow`: Auto's read of another level (`probe` in `src/core/quality.ts`: a first visit's, and every
  seventh day's) as a player's first key meets it: the level switched and, 0, 1, 3, 12 and 40 frames on, the window
  gone full screen as I opens the bag, and back.

**It reads the game's own watch too** (`src/engine/leftOutWatch.ts`): the game notes every stretch of frames it
shows with draws left out, from the loading screen's end on, among the boot's notes a report carries. The command's
second line says what the page's boot noted (any stretch is a problem), and it ends with its canary, in every run:
every new pipeline held back as a busy GPU holds it (`PIPELINES.hold`) and a box drawn before the hero that asks for
one of its own (`boxOfItsOwn` in `page/rustReveal.ts`), 40 frames, then let go. The lab must count its draws left
out, and the game's watch must have noted the stretch among the notes, naming what it was drawn without, and ended
it. A first canary, the engine fitting drawing straight onto the screen at once (`rust.directAside` 0), was never
caught by these events: none changes the Resolution.

**What it found: nothing.** At Very low, 1910 by 947: 0 draws left out and 0 pipelines first asked for in play over
the 18 events; a return's lobby had nothing left to warm and left none out; `--boot low --probe verylow` left none
out (the first cold switch asked for 52 pipelines in play, made aside). The preview itself, opened as a first visit
and as a return, drew whole. So the report is read as a startup event, a new build's shaders still compiling on a
busy GPU process as the lobby showed, which only a report from that page would say: the watch's notes are for that.
