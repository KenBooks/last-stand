// `lab coop --scenarios inspect`: a village object in reach keeps E with a partner bunched up beside the hero
// (page/coopInspect.ts; from play: "If standing very close to other and an interactable thing, like stash, or duels,
// inspecting should not work since then you cant even interact with it. But only if everyone is bunched up together
// and standing near interactable label in party."). In the village with a room open, the host stands at the stash's
// chest and then at the duels' weapons rack with the guest beside him, nearer than the object: the name over the
// object must say its verb (E is its), the touch Use button offer nothing else, and E open the object, not the partner
// window. Away from every object, E by the guest must open the partner window still; and by the chest, a click on the
// guest from above. `--canary` gives E to the partner nearer than the object, as before: the stash must be found not
// opened. `--pictures`: both screens at each stand before E and after it (out/coop/inspect-*.png).

/** the frames for each game's hero to stand where he's put and his copy to reach the other game */
const TOLD_FRAMES = 150;
/** the frames for a canary's hold to reach the prompt over what E uses */
const SETTLE_FRAMES = 15;
/** the objects stood at with the partner beside: the stash's chest, and the duels' weapons rack */
const AT_OBJECTS = [
  { id: 'chest', name: 'the stash' },
  { id: 'rack', name: 'the duels\' rack' },
];

/** Both heroes stood at `id`'s spots (an object's, or 'open'), the copies told to each other. Null: no spots. */
async function standAt(pair, callPage, id) {
  const [host, guest] = pair.pages;
  const spots = await callPage(host, 'coopInspectSpots', { id });
  if (!spots) return null;
  await callPage(host, 'coopInspectStand', { at: spots.host });
  await callPage(guest, 'coopInspectStand', { at: spots.guest });
  await pair.run(TOLD_FRAMES);
  return spots;
}

/** What E did, in a few words. */
function said(seen) {
  const opened = seen.inspect ? 'the partner window' : seen.opened ?? 'nothing';
  return `E opened ${opened}`;
}

/** What E would use before the press, in a few words. */
function before(seen) {
  const prompt = seen.object ? `the prompt over ${seen.object} says "${seen.says}"` : 'no object prompted';
  const offer = seen.offer ? `, Use offers "${seen.offer}"` : '';
  return `partner ${seen.partners.join(', ')} m off; ${prompt}${offer}`;
}

/** E pressed on the host where both stand, pictured before and after with `pictures` as `<name>-prompt` and
 *  `<name>-pressed` (`canary`: the partner nearer than the object taking E, as before): what E would use, and what it
 *  opened. */
async function pressE(pair, callPage, lines, { name, canary = false, pictures }) {
  const host = pair.host;
  await callPage(host, 'coopInspectHold', { on: canary });
  try {
    await pair.run(SETTLE_FRAMES);
    const seen = await callPage(host, 'coopInspectSeen');
    if (pictures) lines.push(`pictured ${(await pair.picture(`${name}-prompt`)).join(', ')}`);
    const after = await callPage(host, 'coopInspectPress');
    await pair.resync();
    if (pictures) lines.push(`pictured ${(await pair.picture(`${name}-pressed`)).join(', ')}`);
    await callPage(host, 'coopInspectPutAway');
    await pair.resync();
    return { seen, after };
  } finally {
    await callPage(host, 'coopInspectHold', { on: false });
  }
}

/** At object `at`, the guest beside the host: what went wrong, its line added to `lines`. */
async function atObject(pair, callPage, lines, at, { canary = false, pictures }) {
  if (!await standAt(pair, callPage, at.id)) return [`inspect: no spots at ${at.name}`];
  const name = `inspect-${at.id}${canary ? '-canary' : ''}`;
  const { seen, after } = await pressE(pair, callPage, lines, { name, canary, pictures });
  lines.push(`${at.name}${canary ? ' (canary)' : ''}: ${before(seen)}; ${said(after)}`);
  const problems = [];
  if (!seen.partners.some((far) => far < 1.5)) problems.push(`the guest wasn't beside the host at ${at.name}`);
  if (seen.object !== at.id) problems.push(`E wasn't ${at.name}'s (${seen.object ?? 'none'})`);
  if (seen.offer) problems.push(`Use offered "${seen.offer}" at ${at.name}`);
  if (after.inspect) problems.push(`E at ${at.name} inspected the partner`);
  if (after.opened !== at.id) problems.push(`E at ${at.name} never opened it`);
  return problems.map((problem) => `inspect: ${problem}`);
}

/** Away from every object, the guest beside: E must inspect him. */
async function inTheOpen(pair, callPage, lines, { pictures }) {
  if (!await standAt(pair, callPage, 'open')) return ['inspect: no spot away from every object'];
  const { seen, after } = await pressE(pair, callPage, lines, { name: 'inspect-open', pictures });
  lines.push(`away from every object: ${before(seen)}; ${said(after)}`);
  const problems = [];
  if (seen.inReach) problems.push('an object was in reach of the open spot');
  if (!seen.offer?.startsWith('Inspect')) problems.push('Use offered no Inspect away from every object');
  if (!after.inspect) problems.push('E by the partner away from every object never inspected him');
  return problems.map((problem) => `inspect: ${problem}`);
}

/** By the chest, the guest clicked from above: the partner window must open. */
async function clickedAtObject(pair, callPage, lines, { pictures }) {
  if (!await standAt(pair, callPage, 'chest')) return ['inspect: no spots at the stash'];
  const click = await callPage(pair.host, 'coopInspectClick');
  await pair.resync();
  if (pictures) lines.push(`pictured ${(await pair.picture('inspect-clicked')).join(', ')}`);
  await callPage(pair.host, 'coopInspectPutAway');
  await pair.resync();
  const what = click.after.inspect ? 'the partner window' : click.after.opened ?? 'nothing';
  lines.push(`the stash, the guest clicked in the ${click.view} view: ${what} opened`);
  if (!click.onScreen) return ['inspect: the guest wasn\'t on the host\'s screen to click'];
  return click.after.inspect ? [] : ['inspect: a click on the partner by the stash never inspected him'];
}

/**
 * Plays it on `pair` (in a room, in the village). Returns the problems found, its lines added to `lines`.
 */
export async function inspectOrUse(pair, callPage, lines, { canary, pictures }) {
  const problems = [];
  for (const at of AT_OBJECTS) problems.push(...await atObject(pair, callPage, lines, at, { pictures }));
  problems.push(...await inTheOpen(pair, callPage, lines, { pictures }));
  problems.push(...await clickedAtObject(pair, callPage, lines, { pictures }));
  if (!canary) return problems;
  const planted = await atObject(pair, callPage, lines, AT_OBJECTS[0], { canary: true, pictures });
  const caught = planted.length > 0;
  lines.push(`canary: the partner nearer than the stash taking E ${caught ? 'caught' : 'went unseen'}`);
  return caught ? problems : [...problems, 'inspect: canary: E taken by the partner at the stash went unseen'];
}
