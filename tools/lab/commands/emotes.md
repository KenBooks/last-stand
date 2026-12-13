# `emotes`

One command of the lab in full, moved here from [`COMMANDS.md`](../COMMANDS.md) (which lists every command, and the
options every command takes).

`emotes`: the village emotes (#993) played by the hero as set up (`--class`) through recovery (`page/emotes.ts`,
`game/emotes.ts`, `entities/models/emotePose.ts`). Held to, on each frame of each emote:

- every joint of his arms and back within the body's ranges, with 5 degrees of slack (`ROM` and `breaches`,
  `models/anatomy.ts`): the first poses bent an elbow and turned a shoulder past them, which read as a dislocated
  shoulder (Victor's review of #1374, on the mage);
- his parts out of each other, 2 cm at most (`overlaps`): a clap's forearms through his chest, a cheer's fist in his head;
- shoulders, elbows, trunk and head turn at most 14 degrees per frame. Dance also checks the hips, knees and ankles.
- Wave reaches head height and Cheer raises both fists overhead. Clap makes seven separate contacts after entry.
- Dance shifts the hips at least 0.15 rig units and raises each boot at least 8 cm, keeping one within 2 cm of its plant.
- Standing, each carried group shrinks below 1% and returns to full size without a jump of 18% or more in one frame at 60 fps. Hidden equipment gives off no light. The shield and bow stay full size throughout Wave.
- Seated, all four gestures keep gear full size. Gear already set down stays within 3 cm and 10 degrees of its resting pose. The warrior sets down one-handed gear within 2.5 cm of the floor, except the shield during Wave.

`--emotes wave,cheer` runs some alone. Cheer is also repeated while playing, checking the hands lower and rise
again. Sit uses the game's own floor sit and checks that walking gets the hero back up. With
`--class warrior --gear twoHanded --weapon Greataxe --emotes sit` (also Greatsword and Maul)
it checks the arms and equipment against the body every frame going down and back up with the
same 3 cm tolerance as `sit`. Closed fists must stay within 3 cm of the handle.
The seated Sword and Greatsword must touch the floor at both hilt and blade within 3 mm.
For one-handed Warrior gear, interrupt a seated Clap with a one-frame W tap and Dance with a click.
The hands must have time to reach the gear, then lift it before the hips rise. Check for jumps and grip gaps.
For the Archer and Mage, check closed hands on the grip, and flag gear moving over 9 cm or turning
over 14 degrees in one frame. Use `--pictures` to see the reach, pickup and return to standing.
`--pictures` shows two moments from the front, right and game camera, plus four frames of gear returning after Clap
and the settled sit. Dance and the recovery use a full-body view.
The camera stands 4.6 m away to keep raised hands in frame. Look at it as the player sees it before reading any number, a
pose is decided as a person would hold it and only then measured. `--canary` plants three faults one after another (an
elbow bent past its range, a forearm through the chest, a snap of a shoulder) and each must be caught.

Compare both raised knees in the Dance views. The robe should drape over each knee throughout the step.
