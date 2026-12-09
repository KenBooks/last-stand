# `lab levelcost`

What some of a quality level's settings take of the frame on the GPU (`page/levelCost.ts`): the level the page
booted at, as it is, against the same level with settings of its preset swapped (`--with name=value,...`, the
names `data/quality.ts`'s), the two drawn in turns within one page at one held moment. Written for #1256's table of
each level before and after its scene's share (from the owner: "attach table with ms/frame before/after on all
quality levels").

```bash
npm run lab -- levelcost --village --hour 12 --boot medium --screen 832x384@3.75 --with sceneShare=1
npm run lab -- levelcost --village --hour 12 --boot verylow --screen 3840x2160@1 --with sceneShare=1,msaa=0
npm run lab -- levelcost --biome forest --view third --boot low --screen 832x384@3.75 --with sceneShare=1,msaa=0
npm run lab -- levelcost --village --hour 12 --boot high --with sceneShare=1 --canary   # nothing swapped: caught
```

**What it does.** The game's clock stands still. Each side is put to use as the pause menu would put a level (the
preset's settings swapped, `useQuality`, the swap put back), waited for until the engine has switched to its making
(`levelDrawn`) and draws whole (`drawnWhole`: no pipeline still compiling aside, whose draws are left out), then
drawn four frames untimed and six timed by the engine's own GPU clock (`timedRenders` in `page/gpuTurns.ts`: a frame
at a time, each waited for). Eight rounds of the two sides in turn (`--rounds`), so the GPU's drift between minutes
falls on both. It says each side's scene (its size, its samples, whether it's graded from a frame of light or drawn
straight onto the screen), its median frame, the other as times the first, and the median of the rounds'
differences with its spread ("not told from nothing" where the spread covers it).

**As main drew a level** is `--with sceneShare=1`, and `,msaa=0` too at Low and Very low, which asked no samples
there. The readings are `docs/agents/upscale.md`'s table (an S25's screen and 4K; the village and the Thornwood).
Very low's other side is then the making drawn straight onto the screen (`rust.direct`), which no level reaches in
play since its scene is half the screen's pixels each way: this is what times one against the other.

**`--levels`: every level against Low's** (`page/levelCosts.ts`), the costs Auto's jump estimates the levels by
(`LEVEL_COST` in `src/data/quality.ts`, `docs/agents/quality.md`). Every level is drawn in turns in the one page, each
at its own share of the screen's pixels (the Resolution at Auto), at all of them and at half each way (a share the
player fixed), three rounds by default, and each said as times Low's frame: at its own share, and at a share held
(the dearer of the two). A first model fitted a line through each level's two shares (a part fixed, a part a pixel)
and read Medium's own share at 3.40 ms where it drew 2.6: the MSAA samples a level asks hang on the scene's pixel
ratio (`samplesOn`), so at 2880x1800@2 Medium drew one sample at every pixel and four at half of them. Each case is
timed as it's drawn now. A level read no dearer than the one below it is a problem (the jump needs them in order).
Read it loaded (`--screen 2880x1800@2`, `--device phone`): at 2560x1440 this GPU's frames are half a millisecond,
its clock idles, and at a share held Medium read cheaper than Low. `--device laptop` (14400x7310 here) ran this
GPU out of memory at High (656 ms, errors in the page): read its levels below High alone. `--canary` draws every
side as the booted level, which must read as the same frame at every share.

```bash
npm run lab -- levelcost --levels --village --hour 12 --screen 2880x1800@2
npm run lab -- levelcost --levels --village --hour 12 --device phone
npm run lab -- levelcost --levels --village --hour 12 --screen 2880x1800@2 --canary
```

**Two sides that drew the same frame are a problem**: the same scene size, samples and making on both means the
swap changed nothing the frame draws, and the two times are one frame's noise. `--canary` swaps nothing in, which
must be caught so.

**Why not `passes --ab`.** It couldn't tell the levels apart: High, the same on both commits, read 5.8 ms against
2.8 and then 5.4 against 8.3. An A/B's two browsers draw at once, the lab server boots its next page on the same GPU
as a command ends, the village is lit for the real clock's hour unless it's held (`--hour`), and main's side is
kept from an earlier run (`out/ab-cache`). Turns within one page share all of that.

**Read a cell's two numbers against each other, never a level's against another's**: two commands are pages
minutes apart, and at a millisecond a frame this PC's GPU clock wanders by more than the levels differ (Low's
Thornwood as main drew it read over Medium's). And it is a desktop card's time: a phone's own frame is the pause
menu's Profile this spot, on the device.
