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
