# `lab sparkle`

The glossy things of every place as the player walks and strafes past them (`page/sparkle.ts`): from play, "Odo's
bottles are flashing/sparkling when walking / strafing", then "other objects too".

```bash
npm run lab -- sparkle                                    # High: every place's walks, the offenders ranked
npm run lab -- sparkle --places merchant,tavern           # some places alone (labels below)
npm run lab -- sparkle --canary                           # a blinking speck before each walk, which must be caught
npm run lab -- sparkle --levels high,medium,low,verylow   # each walk at every level
npm run lab -- sparkle --ab                               # against origin/main
```

**Its places** (`page/sparklePlaces.ts`): each house's room at night (`merchant`, `library`, `records`, `tavern`),
the hero at its middle strafing facing each of its four walls through the eyes, and in Odo's shop the three walks
along the shelves behind his counter where the sparkle was first seen; the village's square by night and by day
(`square-night`, `square-day`) and both battlegrounds (`forest`, `crypt`), strafing facing each of four ways through
the eyes and over the shoulder. A strafe is centred on its stand. The whole sweep with `--ab` took 12 minutes on the
lent 4080 laptop: run it there (`loaner run ... -- npm run lab -- sparkle --ab`), and a few places here while
iterating (Odo's shop alone is under a minute a side).

**What it does.** In each place the game runs a moment to settle; then its clock stands still (no flame flickers, no one
moves; the hero and every skinned mesh are hidden, while a figure's parts that aren't skinned, the librarian's head
and spectacles, stay in view and still) and the camera alone is moved 4 cm a frame (a walk at 60 frames a second)
for 90 frames. Every frame is drawn twice, as it is and with every glossy material (roughness 0.4 or less) made
rough, with the eye's adaptation held so both are graded alike: what the first has over the second, pixel by pixel,
is the highlights' light alone. Whatever stands before a bottle, the HUD's prompts and the lamps' flames are the same
in both draws, and summed as they were (the frame's brightest pixels in each thing's box) the first reading was a
candle's flame passing near the camera and the "Trade gear" prompt over the bottles.

The glossy meshes are merged a material (`mergeRoom`), so each is cut back into its things (`page/sparkleThings.ts`)
by its vertices joined within 1.2 cm and by its triangles (by vertices alone the fountain's water, 300 over two
metres, was 104 scraps, each too small to read), and each thing's highlight light is summed over its box on the
screen each frame (`page/sparkleJudge.ts`). A frame the thing isn't on the screen in is unseen, not dark. A highlight
the pixels sample smoothly slides over the glass and its light changes little from a frame to the next; one narrower
than a pixel falls on a pixel's middle in one frame and between them in the next. A thing **sparkles** where its
flicker (its light's change against the line between its frames before and after, a share of its light) is over 0.5,
or it blinks (a frame over twice both its neighbours, by half a pixel's white and half its own mean light or more)
over 4 times in a walk. Judged by half a pixel's white alone, a brass rim of Odo's of 17.6 a frame blinked 8 times at
a flicker of 0.07, its dim frames 3% of its light. Faceted things (flat-shaded: the gems) are listed apart and not
judged: a facet catching a candle for a frame is how a cut gem glints. The things that sparkle are then ranked across
every place, each thing once at its walk of most flicker.

**The canary** floats a speck of white light 1.5 m before the camera as it stands at each walk's middle, lit in one
frame of two in the frame drawn as it is alone, a thing of its own. Planted on a bottle it went unseen where a shelf
hid the bottle, and as its box drifted off the bottle in a strafe; 2.5 m ahead it floated behind Odo's shelves. In a
canary run the speck's bloom spreads into the boxes round it, so the ranked list there is the speck's, not the
place's: judge places by a run without it.

**What it read.** On main (Bulwark with no specular anti-aliasing) at High, 85 things sparkled: 64 in Odo's shop (the
shelf bottles' glass, roughness 0.05 to 0.15, under its candles and lanterns, a flicker up to 1.6 and 28 blinks a
walk; the glass and the potions on the shelf by the door; its brass), 12 on the square at night (dark materials of
roughness 0.28 and 0.35 and a metal one of 0.38, all faint: 1 to 13 a frame), 5 in the tavern (clear glass of
roughness 0.06 and 0.16), 3 in the library (the librarian's spectacles: their brass frame of 0.35 and their lenses)
and 1 in the house of records (a black material of 0.4); none by day on the square, none on the battlegrounds (the
forest has nothing glossy, the crypt 12 things that never sparkle). With the engine's highlight widened by the normals
a pixel covers (Bulwark's `sampled_alpha`) none sparkle anywhere. Low and Very low draw no point light's shine (the
baked light's alone) and in Odo's shop read the same on both.

**Its pictures.** Two strips a place: six frames of a fixed box round the screen's middle from its first walk's 40th
frame, three times their size, the same on any commit (so `--ab` sets main's beside this tree's), and its worst
thing's six frames round its largest change, four times their size, with the walk's middle frame whole, where one
sparkles.
