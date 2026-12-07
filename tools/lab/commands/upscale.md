# `lab upscale`

A scene drawn at fewer pixels than the screen (every level below High: `sceneShare`, Medium 75%, Low and
Very low 50%; 25% is read too, a harness's share, Very low's at first) as it's laid onto the screen (`page/upscale.ts`). The engine lays it through a cubic held to the
texels round each pixel and adds the frame's grain after (`rust.upscale`, `rust.upscaleGrain`, Bulwark's
`set_upscale`: `docs/agents/upscale.md`), where it was one filtered read a pixel of a frame already grained, which
blurs the scene by the share it's scaled.

```bash
npm run lab -- upscale --village --hour 12 --view third --screen 832x384@3.75   # a phone's screen, at 75%, 50% and 25%
npm run lab -- upscale --biome forest --view third --close 0.25,0.15,0.5,0.62   # two close-ups a frame too
npm run lab -- upscale --village --timed                                        # what the cubic takes on the GPU
npm run lab -- upscale --village --canary                                       # the filtered read as the cubic
npm run lab -- upscale --village --tune rust.upscalePull=0.5                    # Catmull-Rom's pull at 75% too
npm run lab -- upscale --village --hour 12 --close 0.382,0.235,0.152,0.248      # the far signpost and the shop's sign
npm run lab -- upscale --village --tune rust.upscaleSharp=0.25                  # the laid frame sharpened a quarter
npm run lab -- upscale --village --hour 12 --view third --letters               # the lettering must show, and is read
npm run lab -- upscale --village --room library --view third --letters          # a room's boards and pages
npm run lab -- upscale --village --room merchant --view third --turned 90 --letters  # faced at Odo's shelves
npm run lab -- upscale --village --view third --canary-letters                  # the lettering left as laid
npm run lab -- upscale --village --at=-13.0,1.6 --zoom 0.3 --hour 12 --letters  # a cottage's label from above
npm run lab -- upscale --village --boot verylow --shares 0.25 --view third      # a level as it plays
npm run lab -- upscale --village --at=-0.6,-5.9 --zoom 0.5 --phase              # its shimmer as the view moves
npm run lab -- upscale --village --at=-0.6,-5.9 --zoom 0.5 --canary-phase       # the maps three times as fine
npm run lab -- upscale --village --boot verylow --view third --canary-specks    # the blades shaded past their edges
```

**What it does.** The game's clock stands still and the eye's adaptation is held. One moment is drawn at every
pixel, then at each of `--shares` (the levels' three by default: 0.75, 0.5, 0.25) laid as main laid it (`rust.upscale` and
`rust.upscaleGrain` 0: one filtered read, the grain the grade's) and as the game lays it (through the cubic at 75%,
half the cubic and half the filtered read at 50% and under: `rust.upscaleHalf`), and, where the maps are read
finer by the scaling (`--tune rust.upscaleFiner=1`; the game leaves it off), a third way with them at the level the
scene's own pixels pick, each frame read whole off the engine's canvas. For each laid frame, and round each point of
`--close` (the part its close-up shows: a sign's lettering read where it stands, which the whole frame's sum
drowns in grass), it says:

- **how much of the whole frame's fine detail it keeps**: the light's change from each pixel to the next across and
  down, summed, as a share of the same sum over the frame drawn at every pixel;
- **how far its pixels are from the whole frame's**, the root of the mean square of their bytes' difference.

The cubic must keep at least 1.15 times the detail the filtered read keeps (`KEPT_MORE`; the least read is 1.37
times), no more than 1.05 of the whole frame's (`KEPT_MOST`: over it, it draws edges the scene hasn't), and lie no
further than 1.15 times as far from the whole frame as the filtered read (`APART_MOST`). Where the maps are read
finer, that laying must keep more of the detail than the same laying with its maps at the scene's own level
(`FINER_MORE`, 1.001 times; the least read is 1.002, the crypt at 75%). The scene drawn at every
pixel is laid by no one, so the cubic's switch must move it no more than a second draw of the same moment does
(`WHOLE_MOST`; two draws of a moment are 0.01 of 255 apart, what the engine moves by its own clock). The game's
clock moved between the frames read is a problem: they'd show two moments.

**Its pictures are made from the pixels it read** (the whole frame and, round each point of `--close`, a crop
enlarged three times as squares): `lab.screen`, the browser's screenshot, steps the game a frame or more as it
waits for the kit's pictures, and the first run compared the hero in two poses, 56 of 255 apart whatever the laying.

**Read on a phone's screen** (`--screen 832x384@3.75`, the canvas 3120 by 1440, High), the detail kept by the
filtered read and as the game lays it, and each one's distance from the whole frame of 255:

| | 75% filtered | 75% laid | 50% filtered | 50% laid | 25% filtered | 25% laid |
| --- | --- | --- | --- | --- | --- | --- |
| the village by day | 59.4%, 9.83 | 81.5%, 10.06 | 42.6%, 12.28 | 56.4%, 12.24 | 27.9%, 15.06 | 42.3%, 15.08 |
| the village by night | 58.9%, 7.67 | 82.9%, 7.73 | 42.5%, 9.57 | 60.4%, 9.40 | 28.4%, 11.70 | 48.1%, 11.53 |
| the crypt | 74.9%, 3.03 | 96.1%, 2.45 | 64.9%, 3.69 | 89.8%, 3.18 | 56.3%, 4.92 | 85.7%, 4.53 |
| the Thornwood | 72.9%, 7.09 | 90.1%, 6.49 | 59.5%, 9.38 | 71.6%, 8.92 | 45.2%, 13.68 | 58.4%, 13.46 |

**Round the village's signs** (`--close 0.382,0.235,0.152,0.248`: the far signpost, the shop's sign; read while the
maps were read finer, `--tune rust.upscaleFiner=1` now), at 75%: the
filtered read keeps 64.1% and 63.3% of the whole frame's detail there, the cubic with its maps at the scene's own
level 85.8% and 90.1%, the game's laying 87.4% and 94.5% (3.39 of 255 from the whole frame round the shop's sign,
from 3.58); at 50% 65.1% and 80.5% (63.9% and 75.4%).

**The lettering is read over its own pixels** (`page/upscaleLetters.ts`, `page/letterPixels.ts`): a sign's face is a
few thousand pixels of a frame of millions, and read with the grass round it its letters' loss or gain doesn't move
the sum. The engine draws what bears lettering again at the screen's pixels over the laid frame (`rust.sharpDrawn`,
`src/core/lettered.ts`, `docs/agents/upscale.md`), so wherever lettering shows (400 pixels of it or more:
`LETTER_PIXELS_LEAST`) each share reads it twice, in a frame laid without the redraw (`rust.sharpDrawn` 0, pictured
as `letters-laid`) and in the game's, each beside the frame drawn at every pixel: the detail kept, the distance, and
its mean light less the whole frame's (a face drawn again in another light than the frame's is a patch pasted on it:
the first redraw, without the light in the air, read 4.25 of 255 darker by day). The lettering's pixels are those
that change as the lettered meshes are hidden at every pixel, inside where their boxes stand on the screen (their
shadows on the ground change too, outside them). Drawn again it must keep 85% to 120% of the whole frame's detail
there (`KEPT_LEAST`, `KEPT_MOST`: one sample a pixel where the frame has four, its edges read a little harder),
win back half of what the laid frame lost (`GAP_CLOSED`; where the laid frame kept 98% or more, `LAID_WHOLE`, no
less than it), and lie within 0.9 of the laid frame's distance from the whole one (`APART_MOST`). `--letters` makes
a view with no lettering a problem; `--room <house>` stands him in a house's room (`--at` a spot of its floor,
`--turned` the way he faces), where the maps' check is left out (every surface near the eye, its map magnified at
any share: the merchant's kept 86.2% either way). The line says how many lettered faces are blended in the frame,
which the engine leaves as laid (a room's copies while a hole or a ghost thins them, `src/world/roomGhosts.ts`:
counted out as "not drawn again" by the lab's first filter, every room read "0 lettered faces", while the engine
drew them all). The readings are `docs/agents/upscale.md`'s table: 91.5% to 99.9% drawn again at any share, where the
laid frame keeps 59% to 77% at 50% and 39% to 64% at 25%. **`--canary-letters`** leaves the lettering as the laid frame has it, which each
share must catch. Its pure part has a unit test (`test/letterPixels.test.mjs`).

**`--phase`: what of a scaled scene changes as the view moves under one of its pixels** (`page/upscalePhase.ts`,
`page/phaseApart.ts` with its unit test; from play at 25%, the grass, the hall's stairs, a column's foot and a
window's frame shimmering as he walked). The view is moved a whole number of screen pixels across and down by its
projection alone (`camera.setViewOffset`: no parallax, the same scene a pixel aside; one move at 75% and 50%, three
at 25%), the frame drawn then is moved back, and what still differs from the frame before is read as the mean
light difference, smoothed over 3 by 3, in 48 px squares of the floor, of 255: for the scene at every pixel (its
floor: grain and what's fixed on the screen, about 1; over 4 nothing was measured), by one filtered read and as the
game lays it, the worst squares named and pictured. The game's laying must read no more than 1.35 times the
filtered read's or 0.3 over it (`PHASE_MOST`, `PHASE_SLACK`: where both read under one, a ratio judges a tenth of
a level). Before the hall (`--village --at=-0.6,-5.9 --zoom 0.5`, High, 1920 by 1080): 0.66 and 0.85 at 75%, 1.20
and 1.36 at 50%, 1.86 and 2.02 at 25%; with the maps read finer 0.99, 1.89 and 3.14, which is why that's off.
**`--canary-phase`** reads the maps three times as fine (1.13, 2.33, 3.92), which each share must catch.

**Dark specks** (`page/darkSpecks.ts` with its unit test, `page/upscaleSpecks.ts`): every frame read is counted
for pixels with no light in them (their brightest channel 12 of 255 or under) whose ring is lit all round (eight
points a scene pixel and two more away, each 40 or over), over the frame's lower half, the ground before him:
a dark place is dark all round, a dark line runs on through its ring, and above the ground a leaf in shade
against the sky is such a pixel too (78 in a million of the whole frame). A laid frame may have at most 60 in a
million (`SPECKS_MOST`) over what the same moment drawn at every pixel has, and that frame at most 150
(`WHOLE_SPECKS_MOST`): by night a lamp-lit tuft's gaps show the unlit ground behind, the scene's own dark pixels
among lit ones (the village at midnight 78 at every pixel, 58 at 75%, 5 at 25%: held to 60 like a laid frame, it
failed a frame main draws the same). The village over the shoulder at Very low reads 3 at every pixel and 0 at 50% and at 25%; the rooms 0 to 8.
**`--canary-specks`** shades the meadow's blades by their coordinates as they reach a pixel (`rust.grassHeld` 0:
314 and 529 there), which must be caught: at 4 samples a pixel a blade seen edge on was a row of black dots.

**A level as it plays** is `--boot <level> --shares <its share>`: the frame at every pixel is then that level's
own (its samples, its grass, its lit shading), drawn by the same making as its share (`rust.direct` is held off
for the measure: at the barest level the engine would draw the whole frame straight onto the screen, another
making, compiled aside while the frames read were still the scaled one, and Very low read "100% of the detail").
**The distance holds in the village and falls elsewhere.** A scene drawn at fewer pixels has its thin things a pixel
aside of the whole frame's (the grass's blades), which a soft laying averages away and a sharp one shows, so the
detail kept is what's judged and the distance only held from growing. With the grain still the grade's (a grain a
scene pixel, scaled up with the frame) the cubic lay further off everywhere it's now nearer, and kept less: the
village 77.4% at 75%, the crypt 85.3%, the Thornwood 86.3%. In the engine's own lab, on a drawn pattern
(`cargo run --profile harness --bin lab -- upscale` in Bulwark), it falls from 6.94 of 255 to 4.85 at 75%.

**The cubic's pull** is 1 at 75% and Catmull-Rom's 0.5 at 50% (`rust.upscalePull`, `rust.upscalePullHalf`, eased
between by the share): with the grade's grain, the village at 75% kept 71.6% at 0.5, 74.5% at 0.75 and 77.4% at 1;
at 50% a pull of 1 kept more by the number and read as cut out of paper in the pictures, so its pull is the
pictures' choice, not this measure's. **The cubic's share at 50%** (`rust.upscaleHalf` 0.5) is `lab shimmer`'s
choice: whole, the village kept 60.4% there and the Thornwood 75.1%, and its leaves crawled a fifth more as the
view moved (`docs/agents/upscale.md`).

**`--timed`** draws the frame each way in turns at the moment held (`page/gpuTurns.ts`) and says what the cubic
takes of the frame on the GPU. On the 4070 Ti at 3120 by 1440: 0.03 ms of a 2.6 ms frame (five filtered reads and a
gather a screen pixel, in place of one read). This PC's GPU says nothing of a phone's: there the pause menu's
Profile this spot times it as a part ("the scene laid onto the screen through a cubic", `src/perf/sceneParts.ts`).
Timed as the median of 24 stepped frames a laying, one after the other, it read 0.5 ms at 75% and nothing at 50%:
the GPU's clock drifting between the two, which turns cancel.

**Its canary** (`--canary`) lays the cubic's frames by the filtered read, which must be caught as keeping no more
detail.
