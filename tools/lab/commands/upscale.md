# `lab upscale`

A scene drawn at fewer pixels than the screen (the pause menu's Resolution, a level's share of a dense phone's
screen, #1241) as it's laid onto the screen (`page/upscale.ts`). The engine lays it through a cubic held to the
texels round each pixel and adds the frame's grain after (`rust.upscale`, `rust.upscaleGrain`, Bulwark's
`set_upscale`: `docs/agents/upscale.md`), where it was one filtered read a pixel of a frame already grained, which
blurs the scene by the share it's scaled.

```bash
npm run lab -- upscale --village --hour 12 --view third --screen 832x384@3.75   # a phone's screen, at 75% and 50%
npm run lab -- upscale --biome forest --view third --close 0.25,0.15,0.5,0.62   # two close-ups a frame too
npm run lab -- upscale --village --timed                                        # what the cubic takes on the GPU
npm run lab -- upscale --village --canary                                       # the filtered read as the cubic
npm run lab -- upscale --village --tune rust.upscalePull=0.5                    # Catmull-Rom's pull at 75% too
```

**What it does.** The game's clock stands still and the eye's adaptation is held. One moment is drawn at every
pixel, then at each of `--shares` (0.75 and 0.5 by default) laid as main laid it (`rust.upscale` and
`rust.upscaleGrain` 0: one filtered read, the grain the grade's) and as the game lays it (through the cubic at 75%,
half the cubic and half the filtered read at 50%: `rust.upscaleHalf`), each frame read whole off the engine's
canvas. For each laid frame it says:

- **how much of the whole frame's fine detail it keeps**: the light's change from each pixel to the next across and
  down, summed, as a share of the same sum over the frame drawn at every pixel;
- **how far its pixels are from the whole frame's**, the root of the mean square of their bytes' difference.

The cubic must keep at least 1.15 times the detail the filtered read keeps (`KEPT_MORE`; the least read is 1.37
times), no more than 1.05 of the whole frame's (`KEPT_MOST`: over it, it draws edges the scene hasn't), and lie no
further than 1.15 times as far from the whole frame as the filtered read (`APART_MOST`). The scene drawn at every
pixel is laid by no one, so the cubic's switch must move it no more than a second draw of the same moment does
(`WHOLE_MOST`; two draws of a moment are 0.01 of 255 apart, what the engine moves by its own clock). The game's
clock moved between the frames read is a problem: they'd show two moments.

**Its pictures are made from the pixels it read** (the whole frame and, round each point of `--close`, a crop
enlarged three times as squares): `lab.screen`, the browser's screenshot, steps the game a frame or more as it
waits for the kit's pictures, and the first run compared the hero in two poses, 56 of 255 apart whatever the laying.

**Read on a phone's screen** (`--screen 832x384@3.75`, the canvas 3120 by 1440, High), the detail kept by the
filtered read and as the game lays it, and each one's distance from the whole frame of 255:

| | 75% filtered | 75% laid | 50% filtered | 50% laid |
| --- | --- | --- | --- | --- |
| the village by day | 59.1%, 9.83 | 81.3%, 10.06 | 42.2%, 12.29 | 56.1%, 12.25 |
| the village by night | 58.6%, 7.67 | 82.7%, 7.74 | 42.1%, 9.57 | 59.9%, 9.44 |
| the crypt | 74.3%, 3.03 | 96.0%, 2.45 | 63.9%, 3.70 | 89.5%, 3.18 |
| the Thornwood | 72.8%, 7.09 | 90.0%, 6.49 | 59.2%, 9.38 | 71.5%, 8.92 |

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
