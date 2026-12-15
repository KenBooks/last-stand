# Bolt return

`npm run lab -- boltswat` checks the same Rift Witch cast against the Warrior in 19 situations.
The Warrior faces +X. The Witch spawns 7.6 m away at each test angle and can cast while rooted.
The lab checks the actual bearing at contact and measures the Warrior’s health loss.
The guard must return her shot at 0°, ±4.9° and ±5°, and let it through at ±5.1°, 35° left, 90° left and behind him.
Two late turns cross the right edge during flight. Only the angle at contact counts.
A tap (early, timed or late), a held or released charge, Rampage and a weapon held idle must all let the bolt through.
Use `--timing` for a single case or `--canary` for the equipped control.

`npm run lab -- boltswat --screen 1280x720@1 --film` records the idle return. Add `--timing rightEdge`
for +5°, `--timing rightOut` for +5.1° or `--close` for the second view.
Use `--film --overhead --timing side` to see the shot from 90° left, or `diagonal` for 35° left.
The fixed overhead camera also writes `track.json` with health and the projected ground positions
of both actors and the guard’s left, center and right rays in screen pixels, one sample per frame.
Frames in `out/boltswat` start at zero and run at 60 fps.
The report gives the caster’s angle, whether an attack was active and the frame of each input and impact.
A frame of -1 means the event never happened.
