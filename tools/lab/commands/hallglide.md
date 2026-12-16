# Hall glide

Run `npm run lab -- hallglide --screen 1152x648@1` to switch views with V outside the hall of heroes and inside looking out. Add `--film` to save the two shots at 60 fps in `out/hallglide`. Add `--ab=ref --fresh` to record a second set against another commit.

Each shot lasts 150 frames. V goes down on frame 42 (counting from zero). The fog must last through the glide and clear afterwards. Inside, the check follows a patch of wall beside the doorway. A jump of more than six green levels in a frame means daylight flashed through it. `--canary` lets the fog fade early inside, as it did before the fix.

Neither shot ends behind a column. The first settled frame must show the columns whole. Waiting until the end of the shot misses the brief flash through the foreground column when the camera arrives.
