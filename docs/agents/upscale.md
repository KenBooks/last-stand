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
- **Its maps are read finer by the share it's scaled** (`TUNE.upscaleFiner` 1, Bulwark's `Lay.finer` and
  `Post::maps_finer`: a level's bias the engine writes into `Globals.cam_right.w`, the lit shader's four map reads
  by `textureSampleBias`). A map is read at the level its pixels' steps across it pick, and a scene at 75% steps a
  third further, so every map was read 0.4 of a level coarser than the frame drawn at every pixel reads it, a whole
  level at 50%: a sign's lettering blurred before it was ever laid (from the owner, of the far signpost at 75%:
  "the text is not very readable still"). Read finer by exactly the scaling it lies nearest the whole frame: round
  the shop's sign at 75% it keeps 94.5% of the whole frame's detail, 3.39 of 255 from it (90.1% and 3.58 at the
  scene's own level); read finer still it drifts off again (3.59 at 1.5 times the scaling, 3.77 at twice).
  **Never a map whose alpha cuts** (a material with an alpha test, `m.emissive.w`): a leaf card's holes read finer
  than the scene's pixels step across them are met by one pixel and missed by the next, and the village's canopy
  was a speckle of sky, the frame 12.05 of 255 from the whole one where it had been 10.06. It crawls a little
  more as the view moves (the square's strafe by day at 75%, `lab shimmer --places square-day --walks
  eyes-strafe-0 --resolution 0.75`: 8 parts and 30 blinks against 7 and 23 with `--tune rust.upscaleFiner=0`;
  the filtered read's 44). `lab upscale` holds it: the laying must keep more of the whole frame's detail than
  the same laying with its maps at the scene's own level, read beside it.
- **A far sign's letters are the scene's pixels' to draw, not the laying's**: the village's signpost seen from the
  street's far end has capitals 5 pixels tall on a phone's screen and under 4 of the scene's at 75%. Read finer
  they are darker and "YARD" reads; "TAVERN" is never drawn right by any laying, and at 50% neither board reads
  (the fourth picture review). So the lettering is drawn at the screen's pixels after the laying (next).
- **What bears lettering is drawn again at the screen's own pixels, over the laid frame** (`TUNE.sharpDrawn`, on;
  `src/core/lettered.ts`'s `lettered(material)`, the record's flag `SHARP` in `draws.ts`; Bulwark's `plan::SHARP`,
  `gpu/sharp.rs`, `shaders/sharp.wgsl`. From the owner: "what stops us from rendering just those at 100%
  resolution and overlay on top of 50% or 75% frame ?", and "not only signs, we should do this with all text in the
  game... inside tavern text, library etc"). A marked face is drawn twice. In the scene as before, where its pixels
  write 0 in the frame of light's alpha (every other opaque pixel 1; what blends over it raises it again by its own
  alpha, so smoke before a sign stays before it), which the grade and the cubic carry to the screen. Then in the
  laying's pass, after the cubic, by a pipeline of its own lit shader at one sample a pixel with no depth, blended
  over the laid frame by that alpha: only where the marked face is what shows. Its fragment grades itself as the
  grade does (bloom, the eye's adaptation by both areas, the highlights' knee, the tone map, the vignette, the
  cool shadows and warm highlights, grain, low health's grey, a blow's red: `sharp_shown`), reading the grade's own
  two targets where the lit shader's group already had bindings, so no pipeline reads a texture more.
  - **Marked** (a material is marked where it's made, never by its mesh): a signpost's arms, the door signs and
    the contributors' board (`paintedFace` in `world/signPaint.ts`); everything `writing()` makes in a room
    (`world/rooms.ts`: name boards, banners, charts, plaques, ledgers, pages, price tags, the tavern's map and its
    party board) but what's passed as a `picture` (the Homestead's paintings, the merchant's runner); an open
    book's pages (`world/openBook.ts`), the shop's bottle labels (`world/bottleLabels.ts`), the compass's card and
    the globe (`world/decor/`). New lettering in the world calls `lettered()` on its material.
  - **The light in the air is the frame's, not the surface's** (`docs/agents/air.md`): the frame lays the air's
    volume over the scene before the grade, and the first redraw, without it, read 4 of 255 darker than the frame
    round it by day (`lab upscale --letters` says a lettering's mean light against the whole frame's). The redraw
    takes the air's summed cells at its own distance (`sharp_aired`), bound where a material's own volume is
    (a bind group of its own a material, kept: `Gpu::sharp_materials`), its reach in the globals
    (`openings[3].yzw`).
  - **What it read** (`npm run lab -- upscale --village --view third --screen 832x384@3.75 --letters`, and
    `--room tavern|library|records|merchant`: over the lettering's own pixels, the detail kept of the frame drawn at
    every pixel and the distance from it of 255, left as laid and drawn again):

    | | 75% as laid | 75% drawn again | 50% as laid | 50% drawn again |
    | --- | --- | --- | --- | --- |
    | the village by day | 93.6%, 7.11 | 99.5%, 3.25 | 72.0%, 12.68 | 97.6%, 4.15 |
    | the village by night | 95.0%, 9.72 | 99.2%, 4.27 | 74.9%, 17.92 | 97.6%, 6.28 |
    | the tavern | 98.3%, 3.00 | 99.7%, 2.10 | 84.2%, 6.26 | 99.4%, 2.19 |
    | the library | 93.8%, 8.22 | 99.7%, 2.95 | 74.0%, 11.99 | 99.1%, 3.67 |
    | the house of records | 94.8%, 6.93 | 98.0%, 4.76 | 81.8%, 9.98 | 98.2%, 6.78 |
    | the merchant's, faced at its shelves (`--turned 90`) | 98.2%, 4.72 | 99.4%, 3.01 | 85.4%, 8.79 | 97.7%, 3.58 |

    Its mean light is within 0.7 of 255 of the whole frame's in every row. The whole frame's own readings (the
    table below) don't move: the lettering is 0.2 to 2% of a frame.
  - **Where it's left as the laid frame has it**: a frame not laid plainly (HDR, photo mode's look, blood round
    the edges; none is needed at Very low at the screen's size, drawn straight onto it); a face that blends, of
    its own or because a room's ghost thins its kind (a room's meshes are blended copies, `world/roomGhosts.ts`,
    drawn solid while nothing thins them, `SOLID`: with the hole round him open or its wall a ghost a board is
    laid, and the lab's line says how many are, "N blended now"); a material with a volume of its own while the air
    is on; an instanced shape that places itself. The redraw has no depth: two marked faces one over the other are
    drawn the farthest first by their middles. Its edges are one sample a pixel, softened by the laid frame's own
    edge in the alpha. A phone's cost and limits are unread: the lit fragment again over the lettering's pixels,
    and a pipeline a marked material's key, asked for ahead with the material's (`ready_material_sharp`).
- **The laid frame can be sharpened, and the game leaves it off** (`TUNE.upscaleSharp` 0, Bulwark's `Lay.sharp`,
  `sharpened` in `post.wgsl`: contrast-adaptive after FSR 1's second pass, four filtered reads a screen pixel
  more, a pixel pushed from the four round it by as much as keeps it among the light they span; eased to none
  at 50% by `easedBy`, none under HDR). It brings back contrast, a greyed stroke dark again, never detail. A
  quarter (`--tune rust.upscaleSharp=0.25`) keeps 90.4% of the village's detail at 75% (82.0% without), 10.47 of
  255 from the whole frame (10.06), round the shop's sign 99.5% and 3.49; a half 103.8%, more than the whole
  frame has, and 11.31; whole 187%. The square's strafe: 35 blinks at a quarter, 41 at a half (30 without). The
  fourth picture review: a quarter the nearer in its pair with a mild sparkle in the canopy, a half reads the
  letters best with grain on the roofs and inked edges, and a half at 50% fails (white speckle on the roofs,
  coarse grain, a cut-out look), which is why it's eased out there. Whether the game turns it on at 75% is the
  owner's choice, put with pictures in #1256; with the lettering drawn at the screen's pixels it has no text left
  to help.
- **What it read** (`npm run lab -- upscale`, `tools/lab/commands/upscale.md`: one moment drawn at every pixel, then
  at each share by each laying; a phone's screen, `--screen 832x384@3.75`, the canvas 3120 by 1440, High). The
  detail kept of the frame drawn at every pixel, by the filtered read and as the game lays it:

  | | 75% filtered | 75% laid | 50% filtered | 50% laid |
  | --- | --- | --- | --- | --- |
  | the village by day | 59.4% | 82.0% | 42.6% | 56.9% |
  | the village by night | 58.9% | 83.3% | 42.5% | 60.7% |
  | the crypt | 74.9% | 96.3% | 64.9% | 90.1% |
  | the Thornwood | 72.9% | 90.7% | 59.5% | 72.6% |

  Its distance from the whole frame falls in the crypt and the Thornwood (3.03 of 255 to 2.45 at 75%, 7.09 to 6.49)
  and holds in the village (9.83 to 10.06 at 75%, 12.28 to 12.27 at 50%: its grass's blades lie a pixel aside of
  the whole frame's at any laying). With its maps at the scene's own level the laid frames kept 81.4%, 82.9%,
  96.1% and 90.1% at 75%, and 56.3%, 60.2%, 89.8% and 71.6% at 50%.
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
  way has a quarter of them: no laying draws what it never had. The fourth (9 sets round the signpost and the
  shop's sign, the maps read finer and the frame sharpened a quarter and a half, each against the laying without)
  couldn't tell the finer read from the scene's own level at the size it looked (a hair darker in the letters'
  strokes, no fault of its own), and judged the sharpening as its bullet above says.
- **Not done**: edge-directed laying (FSR 1's first pass,
  twelve reads), which would smooth the stepped slants at 50% at twice the reads; and what a scaled scene's crawl
  really wants, the frames before it (temporal anti-aliasing), which the engine has none of.
