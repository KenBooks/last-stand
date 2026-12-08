// GitHub's pictures of the contributors answered by the lab (src/ui/screens/contributors: each face is fetched from
// GitHub's avatars' host as the board opens). Fetched from GitHub, a lab page's board changed with whatever a
// contributor's picture was that day, and on the lent laptops, whose jobs reach only the hosts their owner lists, each
// refused picture was an error in the page ("3 errors in the page" failed every `lab ui` there). Each login gets a
// picture of its own, a flat colour made from its name, the same on every PC and every run.

/** any picture on GitHub's avatars' host */
const ON_AVATARS = /^https:\/\/avatars\.githubusercontent\.com\//i;
/** the side of the pictures made (px: the board asks for 144) */
const SIDE = 144;
/** each login's picture once made, by its login */
const made = new Map();

/** The login a picture's address names (`/<login>?size=144`, or `/u/<id>`). */
export function loginOf(url) {
  const path = new URL(url).pathname.split('/').filter(Boolean);
  return decodeURIComponent(path.at(-1) ?? '');
}

/** A colour of `login`'s own, from its letters: the same login always gets the same one (a CSS colour). */
export function colourOf(login) {
  let hash = 0;
  for (const letter of login) hash = (hash * 31 + letter.codePointAt(0)) >>> 0;
  return `hsl(${hash % 360} 45% 45%)`;
}

/** `login`'s picture as PNG bytes, made once. */
async function pictureOf(login) {
  const kept = made.get(login);
  if (kept) return kept;
  // (imported as a picture is first asked for: most commands never open the board)
  const { createCanvas } = await import('@napi-rs/canvas');
  const canvas = createCanvas(SIDE, SIDE);
  const context = canvas.getContext('2d');
  context.fillStyle = colourOf(login);
  context.fillRect(0, 0, SIDE, SIDE);
  const png = canvas.toBuffer('image/png');
  made.set(login, png);
  return png;
}

/** A request for a contributor's picture, answered with the lab's. */
async function answerAvatar(route) {
  const body = await pictureOf(loginOf(route.request().url()));
  const headers = { 'access-control-allow-origin': '*' };
  return route.fulfill({ status: 200, contentType: 'image/png', headers, body });
}

/** Answers GitHub's pictures of the contributors for every page of `context` from now on. */
export async function answerAvatars(context) {
  await context.route(ON_AVATARS, answerAvatar);
}
