# Marks on the ground

Decals (#1176): what a fight leaves on the ground, laid by the engine onto the surfaces under it: every scorch and frost
a skill, a foe or a fire leaves. Read this before laying a new skill's mark, changing how one looks, or changing the checks.

## How it's drawn

- **The engine's** (Bulwark's `marks.rs`, `mark_shapes.rs`, `lay_marks` and `mark_shape` in `shaders/lit/light.wgsl`; its
  ARCHITECTURE.md's Marks): up to 1,024 marks, 16 numbers each (a box over the ground, its turn, kind, colour,
  strength, glow, seed, and whether it's laid on any face). They're held by the ground's cells round the camera as the
  point lights are (16 a cell, the faintest left out), after the lights' cells in the same buffer: no binding, pass
  or pipeline of their own. The lit shader reads its pixel's cell and lays each mark whose box holds the pixel onto
  the surface before it's lit (its colour over the surface's, its roughness, its glow as light), so a mark is lit and
  shadowed as the ground it lies on, at every level, with any samples and in Very low's frame drawn straight onto the
  screen.
- **Where it lies:** only what faces up takes a mark (a wall's foot stops it), unless it's laid on any face. **Never
  on a body**: the engine leaves out a skinned mesh, the hero's arms and a record flagged `NO_MARKS` (4096), which the
  bridge sets on every mesh whose material has a kit (`kitOf` in `engine/draws.ts`: every hero, foe and villager is
  built from `createKit`, so one line covers them all).
- **Its shape is one of five, made once as the engine starts** (Bulwark's `mark_shapes.rs`: scorch, frost, splash,
  crack, ring, from value noise on an integer lattice hash; a sine hash showed its lattice as seams): 128 by 128 a
  kind, its cover and glow a byte each, 160 KB after the marks in the same buffer. The lit shader reads four texels and
  blends them, the mark mirrored by its seed. Made in the shader, the shapes' code was inlined into every lit
  pipeline.
- **What it costs with no mark lying** (the lent 4080, run alone, three turns each): a boot's pipelines as the game
  asks for them 4.3 s against main's 4.1 to 4.2 (+0.13 s, +3%), each alone 24.5 to 25.6 s against 23.0 to 23.6; the
  shapes made in the shader were 4.4 to 4.6 and 25.6 to 26.0. The frame (`scenecost --ab`, 2880x1800@2) within the
  noise there; on the 4070 Ti +0.06 to 0.07 ms of a 3.8 to 4.7 ms scene. A lit pixel with none lying passes a uniform
  branch alone (the cells' fourth global, 1 plus the marks lying). **Time compiles on the lent PC, not this one**: on
  the shared PC one build read 9.6 to 16.9 s in four runs, and `programs --cost --ab` reads its first side about 50%
  high (the branch against itself: 11.1 s and 7.3).

## The game's side

- **`fx/marks.ts`** is the pool: `mark(pos, { kind, size, depth, colour, strength, glow, life, fade, anyFace })`
  lays one on the ground under `pos`, each mark an effect of its own (`addEffect`), so it fades by the game's clock,
  pauses with it and goes with the run's effects (`clearEffects`). Its turn and its shape's seed come from its place,
  so every game in co-op and every run in the lab lays the same shape. A fade is told in 32 steps, not a frame each:
  each step bins the pool again in the engine.
- **`engine/marks.ts`** tells the engine of the pool, only when it changed (`MARKS.changes`); none for a scene apart
  (a guide's portrait). A pool lying still costs a frame nothing on the page.
- **A skill's mark is laid by its cast's visuals**, which run on every game, so co-op shows it on both screens with no
  message of its own (a partner's copy replays the cast).
- **Its level's count** is `marks` in `data/quality.ts` (512, 256, 128, 64), the oldest lifted past it. A count alone:
  the lit shader is the same at every level (a pixel reads its cell's 16 at most, whatever the count).
- **Its two looks** are `scorchMark` and `frostMark` (`fx/marks.ts`): soot `0x08060a` at 0.85 of an opacity, and
  rime `0xb8d6ee` at 0.45 with a glow of 0.03, each `size` across with a 1.5 s fade unless told. Glacial Nova's frost
  was the first (2.1 times its radius, 4 s): at 0.8 and near white it was a white sheet over the crypt's floor, the
  eye's adaptation darkening the rest of the view.
- **Every mesh decal is a mark now** (`decal` in `fx/effects.ts` is gone, and its two textures): Starfall's scorch
  and frost, Power Strike's, Wrath's, Pounce's, Bull Rush's stop and the scrape it lays every 0.09 s, Bloodrush's
  every 0.04 s, the slammers' (`enemyAI.ts`, fewer in a heavy swarm), the rift bolts', the Cinder Brute's blast and
  its lava pool's, the Stag's hooves, burnt props and fire line, the Rootmother's burrows and cage. Each was a
  material and a blended draw of its own (a Bull Rush laid some 25 of them); a mark is neither. A decal's `size` was
  its half-width (`GEO.plane` 2 m across at 1), so a mark is laid at twice it, and its opacity is the mark's share of
  its look's strength.
- **A mark's box follows the ground under it** (`boxOver` in `fx/marks.ts`, `FOLLOW`): the floor's heights
  (`groundHeight`: the dais, a relief's roots and ledges) sampled over its disc as it's laid, at most 40 a side and
  0.2 m apart, and its box stood halfway between the lowest and the highest and deep enough to reach both at 0.55 of
  its half depth (the shader lays it whole to 0.6 of it, fading to 1), 3 m up or down at most. On level ground it's
  the 0.6 m box under its middle as before. Laid at its middle's ground alone, a box reached 0.36 m up or down
  whole and nothing past 0.6, so a mark at a step's foot left a taller step's top bare. No battleground has one yet
  (the dais rises 0.35 m, the Thornwood's roots 0.4 at most, by the palisade; the yard is level), a new map may.
  Laying a Nova's mark takes 0.07 ms with it, a trail's 0.005 ms.

## Checks

- **`npm run lab -- marks`** (`page/marks.ts`; `--skill` any skill that lays one mark, `--class warrior --skill
  powerStrike`, `--biome crypt|forest`): Nova cast from above in the open, the ground pictured straight down with
  the marks and without them at one moment, 140 frames after the press (Power Strike's blow at 0.9 s and its
  burst over, Nova's frost not yet fading: at 90 frames the burst hid the scorch on both sides). The pixels they
  change must be 15% of the mark's disc at least (Nova's frost 54%, Power Strike's scorch 32% in the crypt and
  22% in the Thornwood: judged by the picture's whole, soot on the crypt's dark floor read 0.91% against a 1%
  floor), centre within 0.5 m of where it was laid (0.10 m, 0.41), and none may be left once its life is over.
  With `--ab`, main's side (no marks: `fx/marks.ts` loaded through `import.meta.glob`, none there) pictures its
  mesh decal at the same moment, so the sheet is main's decal beside the mark. `--canary` lays
  every mark 2 m east, read 1.95 (2.33). A cast that leaves several lying (Starfall a scorch and a frost a
  crystal, a trail) is judged by their discs' union instead (`page/markFootprint.ts`, unit tested): 15% of it
  changed at least, and at most 5% of the changed pixels off every disc (0.3 m past each rim); its canary,
  2 m east, reads Starfall 24% off. Starfall 6 marks over 30 m², 61% changed, 0% off. Every run says how many
  marks the cast laid and the most lying at once against the level's pool: Bloodrush 6 (`--class warrior
  --gear bare --skill bloodrush --at 30`: a trail's marks are gone by 140 frames) and Bull Rush 7 (`--at 100`),
  of Very low's 64 (`--boot verylow`): no skill comes near it. Read while a bright effect still covers the
  marks, darkening the floor under it changes the bloom round it: Bull Rush at 40 frames, its impact's ring
  still up, read 23% off its discs. Stood by the crypt's wall, where the set-up stands him by default, the wall
  cuts the mark as it should and
  its middle read 0.58 m off, away from the wall: the measure stands him in the open. `--stand step` lays a step of
  the lab's own beside him (`page/markStep.ts`: a block 0.8 m high, 3 by 4 m, drawn and in the floor's heights) and
  judges the share of the ground 0.3 m or more off the mark's middle's level it covers against the level floor's
  (`coverByLevel` in `page/markFootprint.ts`): at least 70% of the floor's, which is never whole (a ragged shape,
  pale frost on pale stone: 61%). Nova covers the step's top 100%, main 6%; Power Strike 75%, main 19% (its top 1 m²
  of the scorch; the floor 67%). Its canary lays each box at its middle's ground alone, as main did (`marks.follow`
  0): 6%. It pictures the squares it counted (`page/markCoverPicture.ts`: the step's top green where covered, red
  where bare, the floor blue where covered), so `--ab` sets main's red top beside the branch's green. On the
  Thornwood's roots no stand could be found to fail: none rises past the box.
- **`npm run lab -- coop --scenarios marks --class mage`** (`node/coopMarks.mjs`, `page/coopMarks.ts`): the guest's
  Nova in the run's countdown, its frost on each game where that game shows him (0.00 m on both); `--canary` lays the
  host's marks 2 m east (read 2.00).
- **Bulwark's `lab marks`**: a floor, a wall and a block that takes none, one mark over all three: 6.3% of the
  picture changed, none of the wall's side or the block; canaries the mark on any face (12.7% of the wall) and the
  block's flag off (52.9% of it). 1080p on the 4070 Ti: 0.204 ms with none, 0.247 with 10, 0.309 with 1,000.
- **Chrome's WGSL compiler is stricter than naga**: `a * b ^ c * d` with no brackets was taken by Bulwark's
  `cargo test` and refused by Chrome, so no lit shader compiled and the game drew nothing lit. `lab marks` caught it
  at its first run (0.00% changed, the page's errors). Run a game lab command after any change to the lit shader.

## Not done yet

- A phone's cost isn't read on a phone: every lit pixel now reads its cell's first index, marks or none. Played
  as the S25 Edge (`lab perf glacialNova --class mage --device phone --ab=77b7beff6`, the commit before the
  marks), its GPU read the same with Nova's frost lying (8.1 ms, 90th 9.7 before and 9.3 after) and within the
  shared PC's noise standing (5.2 against 6.0 ms, 90th 10.4 against 8.5: `perf`'s 60 frames a phase, once a
  side, read +15% that isn't there); 64 KB a frame fewer written. Timed by the GPU's clock in turns instead
  (`scenecost --biomes forest --level medium --screen 3823x1764@2 --ab=77b7beff6`, the phone's 27 Mpx, 6 rounds),
  the scene is no slower: every surface's shader 4.55 ±0.23 ms before and 4.28 ±0.06 after, every mesh 6.87
  ±0.13 and 5.87 ±0.17. A phone's tiled GPU isn't played by this one: the pause menu's Profile this spot is the
  reading on the device.
