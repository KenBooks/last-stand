// The guide's foes clicked as a player clicks through them fast, from the page alone, so any build takes it:
// `--read @tools/stalls/walks/guideClicks.js` with `--scenario boot` (a return: `--return`). From play, "fast clicks
// in guide still freeze eventually", at "5 clicks per second, for 2-3sec": G pressed in the lobby, the Foes tab
// chosen, its entries clicked one every 200 ms for 3 s, round them again as they run out, then 2 s more. Every
// frame is timed by the browser's own clock (the installed Chrome, real time), and said a half second at a time: the
// frames, the longest gap, the frames over a 144th of a second. Last, whether the last entry clicked is the one shown
// and its page has words. It goes to `out/read-N.json` (traced; `--before`, untraced: `read-N.before.json`). The
// lab's `guidewalk` steps the same clicks on its fixed clock (its rounds at a pace and in bursts); this is their cost
// in real time, which the lab's clock can't give.
(async () => {
  const CLICK_EVERY_MS = 200;
  const CLICKING_MS = 3000;
  const AFTER_MS = 2000;
  const STILL_MS = 1500;
  const SLICE_MS = 500;
  const OPEN_MOST_MS = 15000;
  const POLL_MS = 100;
  const FRAME_BUDGET_MS = 1000 / 144;
  const log = [];
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  /** `code` pressed and let go as a keyboard sends it (the game reads `code`). */
  async function press(code, key) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }));
    await wait(POLL_MS);
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true }));
  }

  /** Waits till `ready()` holds, at most `most` ms; says whether it did. */
  async function until(ready, most) {
    for (let waited = 0; waited < most; waited += POLL_MS) {
      if (ready()) return true;
      await wait(POLL_MS);
    }
    return ready();
  }

  /** Frames watched for `ms`, said a half second at a time (a phase of the walk), its worst kept. */
  function watch(name) {
    let slice = { frames: 0, longest: 0, over: 0 };
    const slices = [];
    let last = performance.now();
    let watching = true;
    const onFrame = (now) => {
      const gap = now - last;
      last = now;
      slice.frames++;
      slice.longest = Math.max(slice.longest, gap);
      if (gap > FRAME_BUDGET_MS * 1.5) slice.over++;
      if (watching) requestAnimationFrame(onFrame);
    };
    requestAnimationFrame(onFrame);
    const timer = setInterval(() => {
      slices.push(slice);
      slice = { frames: 0, longest: 0, over: 0 };
    }, SLICE_MS);
    performance.mark(`walk: ${name}`);
    return () => {
      watching = false;
      clearInterval(timer);
      const frames = slices.reduce((sum, each) => sum + each.frames, 0);
      const seconds = (slices.length * SLICE_MS) / 1000;
      const longest = Math.max(0, ...slices.map((each) => each.longest));
      const over = slices.reduce((sum, each) => sum + each.over, 0);
      const rate = seconds ? (frames / seconds).toFixed(0) : '-';
      log.push(`${name}: ${rate} frames a second, the longest gap ${longest.toFixed(0)} ms, ${over} over 1.5 frames`);
      slices.forEach((each, at) => {
        const from = ((at * SLICE_MS) / 1000).toFixed(1);
        log.push(`  ${from} s: ${each.frames} frames, the longest ${each.longest.toFixed(0)} ms`);
      });
    };
  }

  document.querySelector('.tr-skip')?.click();
  let done = watch('the guide shut');
  await wait(STILL_MS);
  done();
  await press('KeyG', 'g');
  if (!await until(() => document.querySelector('#guide [data-gs="foes"]'), OPEN_MOST_MS)) {
    return ['the guide never opened (G pressed in the lobby)'];
  }
  document.querySelector('#guide [data-gs="foes"]').click();
  const entriesOf = () => [...document.querySelectorAll('#guide [data-ge]')];
  if (!await until(() => entriesOf().length > 1, OPEN_MOST_MS)) return ['the Foes tab listed no entries'];
  await wait(1000);
  const entries = entriesOf().map((entry) => entry.dataset.ge);
  log.push(`${entries.length} foes listed`);
  done = watch('the guide open, still');
  await wait(STILL_MS);
  done();

  done = watch(`clicking, one every ${CLICK_EVERY_MS} ms`);
  const began = performance.now();
  let clicked = 0;
  let lastId = '';
  while (performance.now() - began < CLICKING_MS) {
    lastId = entries[clicked % entries.length];
    document.querySelector(`#guide [data-ge="${lastId}"]`)?.click();
    clicked++;
    await wait(CLICK_EVERY_MS);
  }
  done();
  done = watch('after the clicks');
  await wait(AFTER_MS);
  done();
  log.push(`${clicked} clicks`);
  const marked = document.querySelector('#guide .gd-entry.active')?.dataset.ge;
  const words = document.querySelector('#guide .gd-page')?.textContent?.trim().length ?? 0;
  log.push(`the last clicked ${lastId}, marked ${marked}, its page ${words} characters`);
  return log;
})()
