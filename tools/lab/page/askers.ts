// Who asked for a pipeline, read off a stack: the game's own functions in it, the engine's bindings and the lab's
// left out. `guideOpen.ts` reads the stack as a pipeline is asked for in play; `pipelines.ts` reads the one a dev
// build keeps on the census (`PipelineAsked.stack` in src/engine/pipelinesAside.ts) from the boot's start.

/** the frames of a stack that aren't the game's own: the engine's, its bindings', the lab's and the libraries' */
const ASKER_SKIPPED = /pipelinesAside|guideOpen|bulwark|node_modules|\/tools\/lab\//;

/** how many of the game's frames name who asked */
const ASKER_FRAMES = 6;

/** A stack's line as a function's name and its file's place (`render renderer.ts:1181`). */
function frameName(line: string): string {
  const match = /at (\S+) .*\/([^/]+?)(?:\?[^:]*)?:(\d+):\d+\)?$/.exec(line.trim());
  return match ? `${match[1]} ${match[2]}:${match[3]}` : line.trim();
}

/** The game's first few functions in `stack` (an `Error`'s, its first line the message), the nearest first. */
export function askerOf(stack: string): string {
  const lines = stack.split('\n').slice(1);
  const game = lines.filter((line) => line.trim() && !ASKER_SKIPPED.test(line)).slice(0, ASKER_FRAMES);
  return game.map(frameName).join(' < ') || '(none of the game\'s own frames)';
}
