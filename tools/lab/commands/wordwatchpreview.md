# Wordwatch on the live preview

Use `--mixed` to film two live preview clients with six scripted guests on the checkout’s relay. The recording labels the mix throughout. Each guest connects independently and uses its own revision for each move.

Use `--filmEight` for eight isolated browser profiles running the HTTPS preview. This connects them to this checkout's loopback relay so the eight-seat change can be tried before the shared service updates. Stage the boots, pace background tabs, stop at the memory floor or six minutes, and get the owner's permission first on the shared PC. The lab records the host's campfire, arrivals, seats, role selection and four alternating turns. On Windows only the lab browser's own renderers offer cold pages back to the OS after startup. Use `--rehearsal` for a two-player check.

`npm run lab -- wordwatchpreview --rehearsal` records four co-op clues from both seats on the deployed preview. Compare `rounds-keeper.mp4` and `rounds-reader.mp4` in `tools/lab/out/wordwatchpreview`. They share a timeline. The Keeper switches to Tilt and Room for the final two picks so the Reader’s reaching arm is visible from the side. The lab uses the live shuffle, so a rehearsal can include Fog picks.

Use `--battles` to exercise both portals and the party picker with three game pages and five idle guests. The two-player Thornwood run stays active as the third player launches a solo Crypt run. Check the busy rows and the shared village on return. `--eight` is the smaller local seating regression with two game pages and six lightweight connections.

Run `npm run lab -- wordwatchpreview` while PR 1468 is deployed. Four temporary profiles open the real HTTPS preview and join one private party through the relay. The opt-in preview helper enters the tavern and reports seat state. It has no access to the hidden deal. The lab uses the visible controls to play a turn for each team and checks the card labels of both readers.

The Sun reader hosts the party. Compare reader.mp4 and keeper.mp4 in tools/lab/out/wordwatchpreview, recorded from the same wall-clock interval. The test also holds a movement key, turns the camera, orders a cider and checks that leaving ends the game. Requires ffmpeg on PATH.
