# `bagopen`

`npm run lab -- bagopen [--canary] [--profile=eventFrame]`

The frame the bag (the inventory, I) opens or shuts in, on the village's square and in the training yard, by its
parts against a quiet frame. What it found, and what is still over the owner's 1 ms, is
[`docs/agents/ui-bag-open.md`](../../../docs/agents/ui-bag-open.md).

## What it says

For each place, then each event (opened, shut), the middle of 9 turns (`TURNS`), each turn the event undone and done
again:

- **the yardstick**: the lobby's panels made `inert` and back, the page's styles and layout timed after each
  (`restyleYardstick` in `page/pageStyles.ts`, the middle of 15): what a restyle of the 500 elements under them costs
  on this machine now;
- **a quiet frame**, with the bag shut and with it open, and what the open bag costs every frame it shows;
- **the event's time**: the game's writes to the page (`openPanels`), the page's styles and layout after them (asked
  for by the measure, so the frame doesn't pay for them), the frame, and the page again after it;
- **the frame's parts** over a quiet frame's (the game's own frame profile);
- **the page's styles the frame itself asked for**: what the frame wrote to the page inside its update, brought up
  to date for the first to ask after each write, and which function paid (`page/pageAsks.ts`: `checkVisibility` and
  `getComputedStyle` wrapped, the asker read off the stack);
- **every element written** in the event, with the attributes written (a `MutationObserver`);
- **the counts**: the sheets' nodes followed, boxes read, changes sent to the engine, pictures painted and their
  pixels, the page's styles asked, in the event's frame and in the 8 after it.

## What it holds

- The page's styles after the writes are at most 0.6 of the yardstick (`STYLES_SHARE`): a share of a restyle read
  on the same page at the same moment, so the hold is the same on a loaded PC and a lent one. Plain runs read about
  0.3 of it (0.3 ms of 0.7 on the lent 4080).
- The counts stay under loose ceilings (`MOST`): 120 nodes followed, 130 changes sent, 24 elements written, 12
  pictures painted, 14 asks of the page's styles.

## Its canary

`--canary` makes the stowed panels `inert` as the bag shuts and takes it off as it opens, as `openPanels` once did
(`setPanelsInert`): the styles then read 0.9 to 1.8 of the yardstick, and it must be caught at all four events
("caught at 4 of 4 events"). The first canary, every tree following whole, went unseen: a whole follow is 118 nodes
against 92 as it is, under the ceiling.

## Reading it

- Its times aren't the same twice (they're the browser's own clock's, `__labClock.realNow`, some 0.1 ms a step), so
  a difference under 0.3 ms is noise, and on a shared PC a quiet frame moved from 4 to 12 ms: time a change on a
  lent PC, `--exclusive`, and compare the counts and the written elements first, which are exact.
- The lobby's HUD (`#hud.lobby`) has its children but the minimap `display: none`: a probe in that state times
  their restyle as free. The yard's practice shows them.
- `--profile=eventFrame` says where the event's frame went by the game's functions.
