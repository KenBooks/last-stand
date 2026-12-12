// What the lab's commands that play games in one room against a relay of their own share (`fightservice`,
// `hostleaves`): each game's page called by its module's functions, the findings with a canary's faults, and the
// games stepped together until a state comes.
import { labError } from './errors.mjs';

/** how long a step is given to come about (ms of the browser's own time: the relay's answers, the games' words) */
export const STEP_MS = 30000;
/** how long between reads, and how many frames each game steps between them */
const READ_MS = 150;
const FRAMES_A_READ = 2;

/** Calls `fn` of a page module (`page/<module>.ts`) in `page` with `args`; a failure names the command and the call. */
async function callIn(command, page, module, fn, args = {}) {
  try {
    return await page.evaluate(async ([module, fn, args]) => {
      const loaded = await import(`/tools/lab/page/${module}.ts`);
      return loaded[fn](window.__lab, args);
    }, [module, fn, args]);
  } catch (error) {
    throw labError(`${command}: ${fn}: ${error.message}`);
  }
}

/** One game of the room: its page, its name in the lines, the page module its command calls. */
export class Game {
  constructor(command, page, name, module, stateFn) {
    this.command = command;
    this.page = page;
    this.name = name;
    this.module = module;
    this.stateFn = stateFn;
  }

  /** `fn` of the command's page module. */
  call(fn, args) {
    return callIn(this.command, this.page, this.module, fn, args);
  }

  /** `fn` of another page module (`page/<module>.ts`). */
  callOf(module, fn, args) {
    return callIn(this.command, this.page, module, fn, args);
  }

  /** `fn` of Play together's steps (`page/rooms.ts`). */
  rooms(fn, args) {
    return callIn(this.command, this.page, 'rooms', fn, args);
  }

  state() {
    return this.call(this.stateFn);
  }
}

/** The findings: lines, problems, and the canary's faults seen. */
export class Findings {
  constructor(command, canary) {
    this.command = command;
    this.canary = canary;
    this.lines = [];
    this.problems = [];
    this.faultsSeen = new Set();
  }

  say(line) {
    this.lines.push(line);
  }

  /** `problem` noted unless `fine`; with a canary, a problem of one of its faults is the fault seen. */
  expect(fine, problem, fault = null) {
    if (fine) return;
    if (this.canary && fault) this.faultsSeen.add(fault);
    else this.problems.push(`${this.command}: ${problem}`);
  }

  /** With a canary, each of `faults` said caught, or a problem where it went unseen. */
  judgeCanary(faults) {
    if (!this.canary) return;
    for (const fault of faults) {
      const seen = this.faultsSeen.has(fault);
      this.say(`canary: ${fault} ${seen ? 'caught' : 'went unseen'}`);
      if (!seen) this.problems.push(`${this.command}: the canary's ${fault} went unseen`);
    }
  }

  report() {
    return { text: this.lines.join('\n'), problems: this.problems };
  }
}

/** Every game stepped `FRAMES_A_READ` frames, after a wait of `READ_MS` of the browser's time. */
async function stepAll(games) {
  await new Promise((resolve) => setTimeout(resolve, READ_MS));
  await Promise.all(games.map((game) => game.rooms('roomsStep', { frames: FRAMES_A_READ })));
}

/** Every game read, frames run between reads, until `done(...states)`, at most `STEP_MS`: the last states and
 *  whether it came. */
export async function until(games, done) {
  const start = Date.now();
  for (;;) {
    const states = await Promise.all(games.map((game) => game.state()));
    if (done(...states)) return { states, met: true };
    if (Date.now() - start > STEP_MS) return { states, met: false };
    await stepAll(games);
  }
}

/** Every game stepped for `ms` of the browser's time, as `until` steps them. */
export async function settle(games, ms) {
  const start = Date.now();
  while (Date.now() - start < ms) await stepAll(games);
}
