// `lab coop --scenarios floor-pick`: a partner's gear picked up off the village's floor in the close views with Alt's
// cursor (page/coopFloorPick.ts; from play: "in village cannot pick up items dropped by other players in 1st person or
// 3rd person view (using Alt)"). In the village with a room open, the host throws an item of the guest's class before
// him, and the guest, over the shoulder and then through the eyes with the pointer locked for mouse look, holds Alt,
// moves its cursor onto the item's name and clicks: the item must leave the floor on both games and come into the
// guest's stash. Main read the click where the mouse was as the lock was taken, and picked nothing. `--canary` clicks
// beside the name, which must read as not picked.

/** the frames for a throw to land and reach the other game, and for a pick to be ruled by the host and told back */
const TOLD_FRAMES = 150;
/** the close views the guest picks in */
const VIEWS = ['third', 'first'];

/** Every game's floor and the guest's stash, as `coopFloorHeld` reads them. */
async function held(pair, callPage) {
  return Promise.all(pair.pages.map((page) => callPage(page, 'coopFloorHeld')));
}

/** One throw by the host and the guest's pick in `view`: its line, and whether it was picked. */
async function pickIn(pair, callPage, view, canary) {
  const [host, guest] = pair.pages;
  if (!await callPage(host, 'coopThrowBeforePartner')) {
    return { line: `${view}: the host had no partner`, picked: false };
  }
  await pair.run(TOLD_FRAMES);
  const before = await held(pair, callPage);
  const pick = await callPage(guest, 'coopPickWithAlt', { view, canary });
  // (the guest stepped its views alone: its ask is in its own time)
  await pair.resync();
  if (!pick.named) return { line: `${view}: the item's name never showed on the guest's screen`, picked: false };
  await pair.run(TOLD_FRAMES);
  const after = await held(pair, callPage);
  const left = after.map((each) => each.drops).join(' and ');
  const stashed = after[1].stash - before[1].stash;
  const picked = stashed === 1 && after.every((each, index) => each.drops === before[index].drops - 1);
  const line = `${view}: Alt's cursor on the host's item, clicked: on the floors ${left} left, `
    + `${stashed} come into the guest's stash` + (picked ? '' : ` (${pick.said})`);
  return { line, picked };
}

/**
 * Plays it on `pair` (in a room, in the village). Returns the problems found, its lines added to `lines`.
 */
export async function floorPick(pair, callPage, lines, { canary }) {
  const problems = [];
  for (const view of VIEWS) {
    const planted = canary && view === VIEWS[0];
    const { line, picked } = await pickIn(pair, callPage, view, planted);
    if (planted) {
      lines.push(`${line}; canary: clicked beside its name ${picked ? 'went unseen' : 'caught'}`);
      if (picked) problems.push('floor-pick: the canary\'s click beside the name picked the item');
      continue;
    }
    lines.push(line);
    if (!picked) problems.push(`floor-pick: ${line}`);
  }
  return problems;
}
