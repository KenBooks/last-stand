// A side's page opened again as a returning player opens the game.

/**
 * The game opened again on `side`'s page as a returning player opens it: the lab's boot warmed everything, which marks
 * this build as one that warmed here (game/warmup.ts `rememberWarmed`) and keeps its maps; the page is reloaded with
 * its storage kept (`lab.keepStorage`, browser.mjs `freshStorage`) and its loading screen waited out cold, so the
 * game warms behind the lobby what a return warms there. A lab boot clears the page's storage, so a cold one is a
 * first visit's, whose warm-ups wait until something needs them. The page is left stale: the next command boots its
 * own.
 */
export async function asReturn(side) {
  await side.page.evaluate(() => sessionStorage.setItem('lab.keepStorage', '1'));
  const reload = () => side.page.reload({ waitUntil: 'domcontentloaded', timeout: 0 });
  await side.bootBy(side.page, reload, '', true);
  await side.installLab(side.page);
  side.stale = true;
}
