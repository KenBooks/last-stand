# `lab walkup`

The walk up to each house's door, and nothing else (`page/walkUp.ts`, `page/walkUpFrames.ts`). From play: "fps
drop below 100 as user is approaching every building", once each house was loaded as the hero came within 12 m of
its door (#1523). `ui --states roomsHeld` reads the same walk before each house's hold, its opening and its GPU
ledger: ten minutes for the four houses on the lent 4080, twenty-five with `--ab`, and it was run five times to
answer one question (from the owner: "our mistake is running something for 25min to figure out we made it worse").

He stands 11 m east of the door (within `WORKER_NEAR`) and the village's frames are stepped for 3 s of the
browser's time at least, and, where the tree loads a house near its door (`NEAR_FRAMES`: #1523 did, then loaded at
the hold again), on till the room is handed over (`roomHanded`) and the near loading has rested 30 frames (8 s at
most: on a dev build the worker's module loads unbundled, and the Homestead's hadn't answered in 3 s), each let go
to the browser after it, the game's slices timed by the browser's clock (`perfClock`). Each frame is split into the engine's draw (`Bridge.draw`, and of it the records written,
`Draws.frame`), the house loaded near its door (`NEAR_FRAMES`, where the tree has it: main's side reads none) and
the rest. It says the frames, the longest, those over 6.94 ms, the near loading's share, the parts in all and the
five slowest frames by their parts, and of the frames over 6.94 ms those in which the lobby built nothing behind
it (`buildBehind`: the heroes and the guide's pictures, on main too), and the lobby's jobs queued during it. A slow
frame's records (`page/recordWrites.ts`) say the meshes' records written and those waiting unseen, the meshes, maps
and materials new to the engine, their time by part (the unseen written, materials stamped, the frame's own
records, instance sets) and the slowest mesh written or handed over ahead by its path: the Homestead's still
shadow caster, 627,891 vertices, was 26 to 30 ms so. Before each house he stands at the spawn, past
every door's reach, 60 frames and till the lobby has built what it queued (`BuildingWait`): read straight after the
boot, its building was 103 of the 142 frames over budget. A step of the near loading is said by its part (the
build's pieces, the room put in the scene, the meshes handed over, the folk seated) and its slowest seat named:
Hollis's rounds planned by an A* to each shelf (23 ms in one step) and Bertram's dress and cloth (48 ms) were found
so. **Read it on a quiet machine**: on this PC at 100% CPU, main's side, loading nothing, had 122 frames over at
Odo's where it had none an hour before, and a single hair card's step read 85 ms. Time it on the lent 4080
(`loaner run --host PREDATOR-LAPTOP --sync --exclusive --timeout 900 -- npm run lab -- walkup --cold --ab`,
committed first: Loaner syncs commits alone).

- `--houses library,merchant,records,tavern`: the houses walked to (all by default); `records` is the Homestead.
- `--cold`: as a player's boot, the lab's own readies every room ahead.
- `--canary`: every tenth frame held 12 ms more, which it must find.
- `--ab` compares with main; keep `lab:serve` up between rounds.
