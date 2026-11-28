// Rooms as V8 contexts of one thread, each running the fight's one script (server/fight/vite.contexts.config.ts) for
// itself: its own globals, so its own `G` and its modules' own state, while the thread compiles the script once. How
// the dedicated server may hold several rooms to a worker, its code and the worker's own memory shared between them.
import { readFileSync } from 'node:fs';
import { Script, constants, createContext, runInNewContext } from 'node:vm';

/** the names of what Node's globals have and a bare context's don't (timers, the clock, URLs...) */
function hostGlobals() {
  const bare = new Set(runInNewContext('Object.getOwnPropertyNames(globalThis)'));
  return Object.getOwnPropertyNames(globalThis).filter((name) => !bare.has(name) && name !== 'global');
}

/**
 * The fight's script at `file`, compiled once: a function opening a room's fight in a context of its own (its
 * exports, as the module build's). The context's global is an ordinary object (`DONT_CONTEXTIFY`): a sandbox's global
 * is looked through on every read of one, `Math` among them, and a battleground's build took 20 s against 1.6.
 */
export function fightScript(file) {
  // (wrapped in a function, so the script's declarations are its own, not its context's global object's)
  const source = `(function (module, exports) {${readFileSync(file, 'utf8')}\n})`;
  const script = new Script(source, { filename: file });
  const shared = hostGlobals();
  return function openContext() {
    const context = createContext(constants.DONT_CONTEXTIFY);
    for (const name of shared) context[name] = globalThis[name];
    const module = { exports: {} };
    script.runInContext(context)(module, module.exports);
    return module.exports;
  };
}
