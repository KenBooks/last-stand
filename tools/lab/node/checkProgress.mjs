// A check's progress as it runs (`lab check`): each session's task, what it is doing (booting a side's page and how
// far, or running its command), and how long it has taken against what it took last time (`durations.json`). A line
// for each session every `PROGRESS.every` s, and a task far past its usual time called hung and given up, so the
// check goes on to its end. From the owner, after two checks on the lent PCs ran 10 and 20 minutes and said nothing
// past their first line: "we should have a way to tell progress and if jobs are hanging, otherwise we will waste a
// lot of time running it".

/**
 * How often the sessions are said (s), and when a task is late or hung: past `share` times what it took last time
 * and at least `slack` s past it; a task never timed, past `untimed`'s seconds.
 */
export const PROGRESS = {
  every: 30,
  late: { share: 1.5, slack: 60 },
  hung: { share: 3, slack: 300 },
  untimed: { late: 300, hung: 900 },
};

/**
 * What a task's time says of it: 'on time', 'late' or 'hung', `elapsed` s in, against `expected` s (null: untimed);
 * `hungAfter` (s, `--hung-after`), when given, is when any task is hung, its usual time or not.
 */
export function stateOf(elapsed, expected, hungAfter = null) {
  if (hungAfter !== null && elapsed >= hungAfter) return 'hung';
  if (expected === null || expected === undefined) {
    if (hungAfter === null && elapsed >= PROGRESS.untimed.hung) return 'hung';
    return elapsed >= PROGRESS.untimed.late ? 'late' : 'on time';
  }
  const past = (limits) => elapsed >= Math.max(expected * limits.share, expected + limits.slack);
  if (hungAfter === null && past(PROGRESS.hung)) return 'hung';
  return past(PROGRESS.late) ? 'late' : 'on time';
}

/** Seconds as m:ss. */
export function clock(seconds) {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What a task took last time, its work and its boot (s), from `durations.json`'s entry; null if never timed. */
export function expectedOf(entry) {
  if (entry === undefined || entry === null) return null;
  if (typeof entry === 'number') return entry;
  return (entry.step ?? 0) + (entry.boot ?? 0);
}

/** One session's line: its task, how long it has run against its usual time, what it's doing, and its state. */
export function sessionLine(worker, task, now, hungAfter = null) {
  const elapsed = (now - task.started) / 1000;
  const usual = task.expected === null ? 'never timed' : `usual ${clock(task.expected)}`;
  const state = stateOf(elapsed, task.expected, hungAfter);
  const flag = state === 'on time' ? '' : `, ${state.toUpperCase()}`;
  return `  session ${worker}: ${task.name} ${clock(elapsed)} (${usual}), ${task.phase()}${flag}`;
}

/** A check's sessions as they work: what each runs now, and its watchers for a task gone hung. */
export class CheckProgress {
  /** `total`: the tasks the check runs; `hungAfter`: when any task is hung (s, `--hung-after`), or null */
  constructor(total, hungAfter = null) {
    this.total = total;
    this.hungAfter = hungAfter;
    this.done = 0;
    /** each busy session's task: its name, start (ms), usual time (s or null), what it's doing, and its hung watch */
    this.running = new Map();
  }

  /**
   * Session `worker` begins task `name`, which took `expected` s last time (null: never timed); `phase` says what it is
   * doing now. Resolves the promise it returns with `hung`'s value once the task is hung, never otherwise.
   */
  begin(worker, name, expected, phase, hung) {
    let declare = () => {};
    const declared = new Promise((resolve) => {
      declare = () => resolve(hung);
    });
    this.running.set(worker, { name, expected, phase, started: Date.now(), declare, said: false });
    return declared;
  }

  /** Session `worker`'s task is over. */
  end(worker) {
    if (this.running.delete(worker)) this.done++;
  }

  /** The progress now, as lines: how many tasks are done, then each busy session's line. */
  lines(now = Date.now()) {
    const head = `progress: ${this.done} of ${this.total} tasks done, ${this.running.size} running`;
    const sessions = [...this.running].sort(([a], [b]) => a - b);
    return [head, ...sessions.map(([worker, task]) => sessionLine(worker, task, now, this.hungAfter))];
  }

  /** The tasks hung by now, each declared once (its watcher resolved): their sessions' numbers and lines. */
  declareHung(now = Date.now()) {
    const hung = [];
    for (const [worker, task] of this.running) {
      const elapsed = (now - task.started) / 1000;
      if (task.said || stateOf(elapsed, task.expected, this.hungAfter) !== 'hung') continue;
      task.said = true;
      hung.push({ worker, line: sessionLine(worker, task, now, this.hungAfter) });
      task.declare();
    }
    return hung;
  }
}
