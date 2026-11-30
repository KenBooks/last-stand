// `lab coop --scenarios chat-keys`: the chat's Enter as a player's keyboard sends it (page/coopChatKeys.ts; from play:
// "sometimes cannot send messages on enter in chat"), in the village with a room open. On the guest's game Enter goes
// down between two frames with a step between them clearing the keys, as a slow game's does: the box must open. Then
// a line is typed and left 12 s: the box must still be open, and Enter in it must say the line. Main read the Enter at
// the next frame (lost to the step), and shut the box for quiet with the line in it. `--canary` presses another key
// for the first, and types nothing for the second, each of which must be caught.

/** the frames a typed line is left before it's sent (12 s: past the chat's `CHAT.idle`, 10) */
const LEFT_FRAMES = 720;

/**
 * Plays it on `pair` (in a room, in the village). Returns the problems found, its lines added to `lines`.
 */
export async function chatKeys(pair, callPage, lines, { canary }) {
  const guest = pair.pages[1];
  const problems = [];
  const between = await callPage(guest, 'coopChatEnterBetween', { canary });
  const opened = `Enter between two frames, the keys cleared by a step: the box ${between.open ? 'opened' : 'shut'}`;
  if (canary) {
    lines.push(`${opened}; canary: another key ${between.open ? 'went unseen' : 'caught'}`);
    if (between.open) problems.push('chat-keys: the canary\'s other key opened the box');
  } else {
    lines.push(opened);
    if (!between.open) problems.push('chat-keys: Enter between two frames never opened the chat');
  }
  const typed = await callPage(guest, 'coopChatType', { canary });
  if (!typed.opened) return [...problems, 'chat-keys: Enter at a frame never opened the chat'];
  await pair.run(LEFT_FRAMES);
  const sent = await callPage(guest, 'coopChatSendTyped');
  const kept = `a line left typed ${LEFT_FRAMES} frames: the box ${sent.stillOpen ? 'open' : 'shut'}, `
    + `Enter in it ${sent.said ? 'said it' : 'said nothing'}`;
  if (canary) {
    lines.push(`${kept}; canary: nothing typed ${sent.stillOpen ? 'went unseen' : 'caught'}`);
    if (sent.stillOpen) problems.push('chat-keys: the canary\'s empty box stayed open through the quiet');
    return problems;
  }
  lines.push(kept);
  if (!sent.stillOpen) problems.push('chat-keys: the box shut for quiet with a line typed in it');
  else if (!sent.said) problems.push('chat-keys: Enter in the box never said the line typed');
  return problems;
}
