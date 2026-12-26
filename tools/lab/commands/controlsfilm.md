# Live controls recordings

For local review on a machine with Chrome, a hardware WebGPU adapter and FFmpeg on PATH.
Start the lab server with the environment variable `LAB_TAB_CAPTURE=1`. Only that lab browser
accepts capture of the requesting tab. Its fresh game profile has no player saves.
Use `npm run lab -- controlsfilm combat --screen 1920x1080` for Nockshot and Hedgeward.
The other takes are `switch` (add `--ab --fresh` for the old Controls tab), `board`, `rebind` and `camera`.

The Ranger starts in the village at midday, at the notice board or in the training yard.
The lab releases the animation loop to Chrome before recording. Chrome records its own tab
with no audio. Circles follow trusted pointer events. The game receives browser keyboard, mouse
and emulated touch input. The recordings, event log and GPU readouts go in `out/controlsfilm`.
Watch the clips before using them. A lost capture, low cadence or a prompt covering play warrants a retake.
For repeatable layout and regression checks use `ui --states help,controlsInput`, `touch` and `touchlook`.
