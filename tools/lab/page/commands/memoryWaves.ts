// `memoryWaves`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab } from '../lab';
import type { MemoryOptions, MemoryReport } from '../memoryWaves';

/**
 * `lab memory`: the run played wave after wave, the page's memory read after a garbage collection at each wave's end
 * (its heap, the DOM's nodes and listeners, the kit's panels, the engine's memory, the scene's nodes) and held to not
 * growing past the first waves; a canary leaks a little each wave.
 */
export async function memoryWaves(lab: Lab, command: MemoryOptions): Promise<MemoryReport> {
  const { memoryWaves: measure } = await import('../memoryWaves');
  return measure(lab, command);
}
