# Bolt return

`npm run lab -- boltswat` checks the same Rift Witch cast against the Warrior in nine situations.
A tap timed to hit and a charge released on time must turn the projectile friendly, hit its caster and build Frenzy.
Early, late, idle, held, facing away, Rampage and equipped attempts must leave the shot hostile and the Warrior hit.
Use `--timing` for a single case or `--canary` for the equipped control.

`npm run lab -- boltswat --screen 1280x720@1 --film` records the timed tap. Add `--timing early` for the miss
or `--close` for the second view. Frames in `out/boltswat` start at zero and run at 60 fps.
The report gives the frame of each input and impact, with -1 for an event that never happened.
