# Audio under load

Run `npm run lab -- audio-load --cold` in Chrome. The fixture submits a burst of real game particles and sound requests on the same 50 ms frame. It keeps a Void Lance running while Glacial Nova and bolt impacts overlap, then triggers the local hurt cue. It checks each new Web Audio source, samples the music track's output, and checks that the flangers disconnect after the timed effects and the beam's release finish.

Run with `--ab=<pre-fix commit>` to verify the check detects the old unbounded mix and connected flangers. The lab measures the Web Audio graph and track samples. Device output and speaker underruns depend on the player's browser and hardware.
