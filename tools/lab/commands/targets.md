# `lab targets`

Each ranger skill is held at a foe 12 m off. The foes it outlines in red as its targets (`combat/skills/targetOutline.ts`) are checked against those it should strike. `--canary` turns the outlines off.

## `--crowd n`: the cost with a crowd

The owner asked: "will performance be okay? say if we have 1000 enemies in a scene?". `--crowd n` stands n husks on a grid round the aim, 12 m ahead (`page/targetsCrowd.ts`). Each skill is held at them for 60 frames and compared with 60 idle frames read just before. Each frame records:

- how many foes the bow's previews test against their paths, with a budget of 4,000 a frame. This count is judged.
- how many of those tested foes are drawn whole. A whole foe is met by its meshes, five rays at a time (`thickHit` in `combat/strikes.ts`), which is the costly test.
- how many foes are drawn whole, and how many are outlined.
- the frame's time and the hero's `update` and `showAim`, by the browser's clock.

The counts are judged, never the times. On the shared PC, idle frames read anywhere from 13 to 36 ms from one run to the next. Time it on the lent 4080 instead, with `--exclusive`. `--canary` makes the previews test every foe in the arena, as they did before the foes' grid.

These figures are from the lent 4080, `--exclusive`, at 1000 husks, with the CPU held to 86% of its rated speed:

| Held | Frame ms, main | Frame ms, grid | Foes tested a frame, every foe | Foes tested, grid |
| --- | --- | --- | --- | --- |
| Nockshot | 5.2 | 6.7 | 1,350 | 145 |
| Briarflight | 5.3 | 7.7 | 5,000 | 1,809 |
| Lancewood Shot | 7.9 | 9.2 | 5,538 | 2,460 |
| Snarebloom Arrow | 8.8 | 9.0 | 838 | 783 |
| Strawman | 10.1 | 10.3 | 0 | 0 |

The frames of each side were read in a different page, so compare their counts, not their milliseconds. Holding a skill costs 1 to 4 ms over idle on either side. The hero's own time is 1.1 to 2 ms, because testing a foe's circle costs next to nothing. Most of the rest goes on drawing and outlining up to 48 foes whole.

Outlined foes borrow a rig each frame and hand it back in their own update. A count of foes newly drawn whole misses this, because a rig handed back and borrowed again within one frame looks unchanged at the frame's start. Only the pool's own count sees it: about 30 rigs a frame for 48 outlined.

Keeping those rigs across frames was tried, and the change was dropped. Each kept foe was drawn whole and met by its meshes in every preview, and held frames took twice as long: Lancewood Shot went from 9.8 to 21.4 ms, Briarflight from 8.1 to 18.2.
