# The bottom bar's measures

What was learned writing `lab barshow`'s measures (`page/bar*.ts`, `page/framePaints.ts`), one bullet a module,
moved out of [`AGENTS.md`](AGENTS.md) as it passed 60k characters. The rules there hold here: each note in its
alphabetical place, never at the end. The bar itself is [`docs/agents/ui-bar.md`](../../../docs/agents/ui-bar.md).

<!-- sorted -->
- `barLiquid.ts` pictures Power Strike on the warrior with one hand empty. The growing and fading frames must use
  `screenNow`, since finishing animations before the capture would lose the transition. With `--liquid --film`
  the `vine` sequence runs at 30 fps and the separate `liquid` sequence at 60 fps.
- `barShare.ts`: what the bottom bar adds to the frame it shows in (`lab barshow`'s last line): the bag opened and
  shut with the bar following and with its tick taken out, in turns, the middle of 9 each. The page's styles are
  brought up to date inside the time both ways (`stylesSettled`): the first to ask the page whether an element
  shows after the bag's menu is rewritten pays for its styles (2 to 4 ms), the bar's tick asks in that frame and
  with it frozen nobody did, so the bar read 3.7 to 4.9 ms dearer in the yard for the page's own work. Found by
  the profile's frames one by one (who called `checkVisibility` in each), not by its sums. A reading for a quiet
  machine (the lent 4080, exclusive: -0.2 to 0.5 ms), never a line held: on the shared PC it moved by 1 to 3 ms.
- `barShow.ts`: `lab barshow` reads the bottom bar's own pixels each frame after something shows it anew (the bag
  opened, the window gone full screen, both in one frame), each frame held to the one the bar settles on. The
  bar's pixels are where a frame with the bar shown differs from one with it hidden, both drawn at one moment
  (`render()`, the game not stepped): stepped between the two, the grass moving behind the bar was counted its, and
  read 1.6 to 3.6% apart for 33 frames. Only the bar's solid pixels count (changed by 48 of 765 or more), less
  their rim: its soft shadows and antialiased edges are part the world, which moves as the camera glides to the
  bag's view, and read 0.6 to 1.1% apart for up to 11 frames, over the 1% limit in one run of three, with the bar
  the same to the eye. The least a fault reads is 9.6%. The lab's screen is its window, so the screen is said (`BAR_SCREEN`) for the full screen's pieces to
  be made ahead as a player's are, and the bar's first show needs the hero off the yard (`standOnTheSquare`): in
  the yard the bar shows already, and the bag opened there painted nothing new. Its clock is a slow device's
  (`perfClock` 2 ms a read), or a frame's paint budget never runs out. Each canary's plant is on over its own
  events alone: a few paints a frame redraws a change of the screen too, whatever pieces are kept. Its events and
  its canary's plants are `barShowEvents.ts`.
- `barSlide.ts`: `lab barshow --film` samples the drawn row centre and the gap between 4 and Q in slot widths
  through both directions and a reversal. It also checks the training steps against the minimap and compares
  Q just before and after the end of the slide. Measuring just the gap missed a frame change without any
  movement. The canary uses reduced motion to force a jump.
- `barWork.ts`: the bar's own work in a frame, counted: the changes its tick sent the engine (`kitSent` round
  the tick, swapped in its own turn of the kit's ticks) and which of its own pictures were painted (a panel's
  refresh under the bar's root, `Label.paint` inside it, named by what the panel says). A frame's whole count of
  pictures couldn't say whose they were: the first show still painted 29 after the bar was made ahead, the other
  width's pictures and the chevron's among them, found only once they were named. It loads the game's module
  whole (`import *`), so a commit without the bar's `barTick` and `barRoot` still runs under `--ab`, its work
  unknown (`barWorkKnown`).
- `framePaints.ts`: what a frame paints is counted, never timed alone: the pictures painted (`Label.paint`), their
  pixels and the canvases read back (`getImageData`), each wrapped for the frame's length (`paintsIn`). `barshow`
  says them for each event's own frame and the frames after it, and allows no read-back. From the owner's report
  (SJ7N-P529): 132 ms of a frame painting the panels' texts as the bar first showed. The lab's profile named it, a
  column of each new piece read back to find a run's soft rows, four reads in that frame, each waiting for the GPU
  process behind whatever it compiles (10 to 17 ms of the frame on the lent 4080, alone; the owner's 132 in a lobby
  still compiling was not reproduced). The same frame read 45 and 81 ms twice on this shared PC, so the count
  holds it and the times are said beside, by the browser's clock. Its canary reads a 1 px canvas back in each frame's ticks (`plantReadBack`).
