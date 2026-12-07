# A scaled scene laid onto the screen

From `src/engine/AGENTS.md`: how a scene drawn at fewer pixels than the screen (the pause menu's Resolution, a
level's share of a dense phone's screen) is laid onto it, what it was measured against and how it went wrong
before. Read it before changing the laying, the grain or `lab upscale`. Paths are under `src/engine/` unless
they're given whole; the engine's are Bulwark's.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- **The canvas is the screen's size and the scene alone is drawn at a share of it** (`Levels.sceneSize` in
  `levels.ts`): the grade grades the frame at the scene's pixels, and a step after it lays the graded frame onto the
  screen (Bulwark's `post.rs` and `post/lay.rs`, `fs_upscale` in `shaders/post.wgsl`), where the labels, the outline
  and the panels are then drawn at the screen's own pixels. Where the scene is the screen's size there is no such
  step, and at Very low the scene is drawn straight onto the screen with no grade at all: neither is touched by any
  of this.
- **It is laid through a cubic** (`TUNE.upscale`, the engine's `set_upscale`, `cubic_at`): Keys's cubic over the 4 by
  4 texels round each screen pixel in five filtered reads (the two middle weights each way are one read between
  their texels; the four corners, a few hundredths of the sum, are left out), where it was one filtered read a
  pixel, which blurs the scene by the share it's scaled: at 75% the village kept 59% of the fine detail of the frame
  drawn at every pixel, at 50% 42% (`lab upscale`, below).
- **Held to the texels round the pixel** (`TUNE.upscaleHeld`): a cubic overshoots an edge, a pale line along its dark
  side and a dark one along its pale side. One gather of the four nearest texels' green more, and the cubic is
  brought back toward its middle read (which lies among the four) until its green is among theirs, so its colour
  stays on the line between the edge's two. Bulwark's own `lab -- upscale` (a drawn pattern of edges, lines and
  text) holds the overshoot to 1.0 of 255 and catches the cubic unheld. No picture review found a halo.
- **The grain is added after the laying** (`TUNE.upscaleGrain`, `Lay.grain_after`, `grained` in `post.wgsl`): the
  grade's grain is hashed a pixel of what it draws, so added by the grade to a scene at 75% it is a grain a scene
  pixel scaled up with the frame: a regular lattice over dark flat things under the filtered read, and a coarse
  speckle through the cubic, which the first picture review failed ("grain harsher everywhere"). The grade leaves
  it out while the frame is laid, and `fs_upscale` adds the same grain at the screen's pixels, as a frame drawn at
  every pixel has. The laying's step shares the grade's numbers for it (the time). On an HDR canvas the grade keeps
  it (the frame is laid in extended range there): unchecked on an HDR screen.
- **The cubic is whole from 75% of the screen's pixels each way up and half the laying at 50% and under, the
  rest the filtered read's** (`easedBy` in `levels.ts`: `TUNE.upscale` 1, `TUNE.upscaleHalf` 0.5, between the two
  between them; `Lay.cubic` is a share). A scene scaled far crawls more as the view moves the sharper it's laid: a
  thin thing a scene pixel wide is whole in one frame and split over two in the next, and a sharp laying shows
  both as they are. `npm run lab -- shimmer --places forest --walks eyes-strafe-0 --resolution <share> --parts
  "forest,trees' leaves: Oak Medium,trees' leaves: Ash Medium,trees' bark: Oak Medium,trees' leaves: Oak Small"`,
  the same five parts by each laying (`--tune "rust.upscale=0;rust.upscaleGrain=0"` the filtered read,
  `--tune rust.upscaleHalf=1` the cubic whole), their mean flicker and their blinks together:

  | The Thornwood's strafe | filtered read | the cubic whole | half | a quarter |
  | --- | --- | --- | --- | --- |
  | the scene at 75% | 0.69, 31 blinks | 0.66, 26 | | |
  | the scene at 50% | 0.71, 39 blinks | 0.85, 51 | 0.78, 42 | 0.75, 42 |

  At 75% the cubic crawls no more than the filtered read (on the square by day too: its worst part 0.74 against
  0.83, 23 blinks against 44 over the walk's seven parts); at 50% it does, by a fifth, and half of it by a tenth
  for most of the detail (the village 56% of the whole frame's against 60% whole and 42% filtered). **Neither the
  cubic's pull nor its hold is the lever**: at 50% a pull of 0.25 read 0.84 and of 0 0.81, unheld 0.84. Every laying
  of a scaled scene fails the walk as the whole frame does (`commands/shimmer.md`): a part's line is compared, never
  the verdict.
- **The cubic's pull is eased with the share too** (`TUNE.upscalePull` 1 from 75% up, `TUNE.upscalePullHalf` 0.5,
  Catmull-Rom's, at 50% and under): at 50% a scene pixel is four of the screen's, and pulled as hard as at 75% the
  Thornwood's canopy and the crypt's cobbles read as painted, cut out of paper (the first picture review). The
  engine's own lab comes no nearer the whole frame past a pull of 1.
- **What it read** (`npm run lab -- upscale`, `tools/lab/commands/upscale.md`: one moment drawn at every pixel, then
  at each share by each laying; a phone's screen, `--screen 832x384@3.75`, the canvas 3120 by 1440, High). The
  detail kept of the frame drawn at every pixel, by the filtered read and as the game lays it:

  | | 75% filtered | 75% laid | 50% filtered | 50% laid |
  | --- | --- | --- | --- | --- |
  | the village by day | 59.1% | 81.3% | 42.2% | 56.1% |
  | the village by night | 58.6% | 82.7% | 42.1% | 59.9% |
  | the crypt | 74.3% | 96.0% | 63.9% | 89.5% |
  | the Thornwood | 72.8% | 90.0% | 59.2% | 71.5% |

  Its distance from the whole frame falls in the crypt and the Thornwood (3.03 of 255 to 2.45 at 75%, 7.09 to 6.49)
  and holds in the village (9.83 to 10.06 at 75%, 12.29 to 12.25 at 50%: its grass's blades lie a pixel aside of
  the whole frame's at any laying).
- **Its cost** is five filtered reads and a gather a screen pixel more than the one read: 0.03 ms of a 2.6 ms frame
  on the 4070 Ti at 3120 by 1440 (`lab upscale --timed`, the two layings drawn in turns). A phone's own cost is
  unread: the pause menu's Profile this spot times it there as a part ("the scene laid onto the screen through a
  cubic", `src/perf/sceneParts.ts`).
- **The picture reviews** (blind sets of a whole frame's crop, the two layings shuffled): the first failed the
  cubic (the grain, the painted look at 50%), which the grain after the laying and the eased pull answer; the
  second passed it narrowly, the cubic the nearer to the whole frame in all 12 sets and no halo, ringing or colour
  fringe found. What it named at 50% is the scene's own aliasing shown crisp where the filtered read blurred it:
  leaves against the sky as hard-edged shapes with two-pixel steps, studs and stitches as beads bolder than the
  whole frame's, slanted rafters' edges stepped; half the cubic there softens each. A scene at half the pixels each
  way has a quarter of them: no laying draws what it never had.
- **Not done**: a sharpening pass over the laid frame (contrast-adaptive, as FSR 1's second pass), which would bring
  back contrast the scene has at its own pixels and can't add detail; edge-directed laying (FSR 1's first pass,
  twelve reads), which would smooth the stepped slants at 50% at twice the reads; and what a scaled scene's crawl
  really wants, the frames before it (temporal anti-aliasing), which the engine has none of.
